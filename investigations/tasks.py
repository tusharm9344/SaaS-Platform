import redis
import uuid
from datetime import timedelta

from celery import shared_task
from celery.exceptions import Retry

from django.conf import settings
from django.db import close_old_connections
from django.db.models import Max
from django.utils import timezone

from incidents.models import Incident
from ingestion.models import ErrorEvent
from investigations.models import Investigation
from investigations.services import investigate_incident


INVESTIGATION_LEASE_SECONDS = 1800


def claim_investigation(investigation, latest_event_at, lease_owner, now):
    if (
        investigation.status == Investigation.Status.COMPLETED
        and investigation.last_event_at == latest_event_at
    ):
        return "skipped", investigation

    lease_expires_at = now + timedelta(seconds=INVESTIGATION_LEASE_SECONDS)

    if investigation.status == Investigation.Status.RUNNING:
        if (
            investigation.lease_expires_at is None
            or investigation.lease_expires_at > now
        ):
            return "active", investigation

        claimed = Investigation.objects.filter(
            pk=investigation.pk,
            status=Investigation.Status.RUNNING,
            lease_expires_at__lte=now,
        ).update(
            status=Investigation.Status.RUNNING,
            started_at=now,
            lease_expires_at=lease_expires_at,
            lease_owner=lease_owner,
        )
    else:
        claimed = Investigation.objects.filter(
            pk=investigation.pk,
            status__in=[
                Investigation.Status.PENDING,
                Investigation.Status.FAILED,
                Investigation.Status.COMPLETED,
            ],
        ).update(
            status=Investigation.Status.RUNNING,
            started_at=now,
            lease_expires_at=lease_expires_at,
            lease_owner=lease_owner,
        )

    if claimed:
        investigation.refresh_from_db()
        return "claimed", investigation

    investigation.refresh_from_db()
    if investigation.status == Investigation.Status.RUNNING:
        return "active", investigation
    return "claimed", investigation


@shared_task(
    bind=True,
    name="investigations.investigate_incident",
    max_retries=3,
    default_retry_delay=10,
)
def investigate_incident_task(self, incident_id):

    close_old_connections()

    redis_client = redis.Redis.from_url(
        settings.CELERY_BROKER_URL,
        socket_connect_timeout=5,
        socket_timeout=5,
    )

    lock = redis_client.lock(
        f"investigation_lock:{incident_id}",
        timeout=1800,
        blocking=False,
    )

    acquired = False
    investigation = None
    lease_owner = uuid.uuid4().hex
    lease_claimed = False

    try:

        acquired = lock.acquire()

        # Another worker is processing this incident.
        if not acquired:
            raise self.retry(
                exc=RuntimeError("Incident investigation is locked."),
                countdown=10,
            )

        incident = Incident.objects.get(id=incident_id)

        investigation, _ = Investigation.objects.get_or_create(
            incident=incident,
        )

        latest_event_at = (
            ErrorEvent.objects.filter(incident=incident)
            .aggregate(latest=Max("occurred_at"))["latest"]
        )

        claim_status, investigation = claim_investigation(
            investigation,
            latest_event_at,
            lease_owner,
            timezone.now(),
        )

        if claim_status == "skipped":
            return {
                "status": "skipped",
                "reason": "Investigation already includes the latest error events.",
                "incident_id": str(incident.id),
            }

        if claim_status == "active":
            return {
                "status": "active",
                "reason": "Investigation is already running.",
                "incident_id": str(incident.id),
            }

        lease_claimed = True

        Incident.objects.filter(id=incident.id).update(
            status=Incident.Status.INVESTIGATING,
            updated_at=timezone.now(),
        )

        # Execute RCA.
        investigation._lease_owner = lease_owner
        investigation = investigate_incident(
            incident,
            investigation,
        )

        if (
            investigation.status != Investigation.Status.COMPLETED
            or investigation.lease_owner
        ):
            return {
                "status": "active",
                "reason": "Investigation was reclaimed by another worker.",
                "incident_id": str(incident.id),
            }

        # RCA completed does not mean the incident is resolved.
        Incident.objects.filter(id=incident.id).update(
            status=Incident.Status.OPEN,
            updated_at=timezone.now(),
        )

        return {
            "status": "completed",
            "incident_id": str(incident.id),
            "investigation_id": str(investigation.id),
        }

    except Retry:
        raise

    except Incident.DoesNotExist:
        return {
            "status": "failed",
            "reason": "Incident not found.",
            "incident_id": str(incident_id),
        }

    except Exception as exc:

        if self.request.retries >= self.max_retries:

            failed = False

            if lease_claimed:
                failed = Investigation.objects.filter(
                    incident_id=incident_id,
                    status=Investigation.Status.RUNNING,
                    lease_owner=lease_owner,
                ).update(
                    status=Investigation.Status.FAILED,
                    summary=(
                        f"Investigation failed after retries: "
                        f"{str(exc)[:1000]}"
                    ),
                    lease_expires_at=None,
                    lease_owner="",
                )

            if failed:
                Incident.objects.filter(id=incident_id).update(
                    status=Incident.Status.OPEN,
                    updated_at=timezone.now(),
                )

            return {
                "status": "failed",
                "reason": "Maximum retries exhausted.",
                "incident_id": str(incident_id),
            }

        pending = False

        if lease_claimed and investigation:
            pending = Investigation.objects.filter(
                incident_id=incident_id,
                status=Investigation.Status.RUNNING,
                lease_owner=lease_owner,
            ).update(
                status=Investigation.Status.PENDING,
                lease_expires_at=None,
                lease_owner="",
            )

        if pending:
            Incident.objects.filter(id=incident_id).update(
                status=Incident.Status.OPEN,
                updated_at=timezone.now(),
            )

        raise self.retry(exc=exc)

    finally:

        if acquired:
            try:
                lock.release()
            except redis.exceptions.LockError:
                pass

        close_old_connections()
