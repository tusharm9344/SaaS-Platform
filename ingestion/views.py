import uuid

from django.db import transaction
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from applications.models import Service
from applications.services.api_keys import verify_api_key

from ingestion.models import ErrorEvent
from ingestion.serializers import ErrorEventSerializer
from ingestion.services import redact_sensitive_data

from incidents.services import group_error_event
from investigations.tasks import investigate_incident_task


class ErrorIngestionView(APIView):

    authentication_classes = []
    permission_classes = []

    def post(self, request):

        raw_key = request.headers.get("X-API-Key", "")
        api_key = verify_api_key(raw_key)

        if api_key is None:
            return Response(
                {"error": "Invalid or revoked API key."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not api_key.application.is_active:
            return Response(
                {"error": "Application is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = ErrorEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        validated_data = serializer.validated_data

        service_name = validated_data.pop("service_name")
        event_id = validated_data.pop("event_id", None) or uuid.uuid4()
        environment = validated_data["environment"]

        validated_data["message"] = redact_sensitive_data(
            validated_data["message"]
        )

        validated_data["exception_type"] = redact_sensitive_data(
            validated_data.get("exception_type", "")
        )

        validated_data["stack_trace"] = redact_sensitive_data(
            validated_data.get("stack_trace", "")
        )

        with transaction.atomic():

            existing_event = (
                ErrorEvent.objects.select_related(
                    "incident",
                    "service",
                )
                .filter(
                    application=api_key.application,
                    event_id=event_id,
                )
                .first()
            )

            if existing_event:
                return Response(
                    {
                        "event_id": str(existing_event.event_id),
                        "record_id": str(existing_event.id),
                        "incident_id": (
                            str(existing_event.incident_id)
                            if existing_event.incident_id
                            else None
                        ),
                        "service_id": (
                            str(existing_event.service_id)
                            if existing_event.service_id
                            else None
                        ),
                        "service_name": (
                            existing_event.service.name
                            if existing_event.service
                            else None
                        ),
                        "service_created": False,
                        "fingerprint": existing_event.fingerprint,
                        "status": "duplicate",
                        "duplicate": True,
                        "message": "Event was already accepted.",
                    },
                    status=status.HTTP_200_OK,
                )

            service, service_created = Service.objects.get_or_create(
                application=api_key.application,
                name=service_name,
                environment=environment,
            )

            event, created = ErrorEvent.objects.get_or_create(
                application=api_key.application,
                event_id=event_id,
                defaults={
                    "service": service,
                    **validated_data,
                },
            )

            if created:
                Service.objects.filter(pk=service.pk).update(
                    last_seen=timezone.now(),
                    is_active=True,
                )
                incident = group_error_event(event)

                # Schedule RCA only after the transaction commits.
                transaction.on_commit(
                    lambda incident_id=str(incident.id):
                        investigate_incident_task.delay(incident_id)
                )
            else:
                incident = event.incident
                service = event.service

        return Response(
            {
                "event_id": str(event.event_id),
                "record_id": str(event.id),
                "incident_id": str(incident.id) if incident else None,
                "service_id": str(service.id) if service else None,
                "service_name": service.name,
                "service_created": service_created,
                "fingerprint": event.fingerprint,
                "status": "accepted" if created else "duplicate",
                "duplicate": not created,
                "message": (
                    "Error event stored and grouped successfully."
                    if created
                    else "Event was already accepted."
                ),
            },
            status=(
                status.HTTP_201_CREATED
                if created
                else status.HTTP_200_OK
            ),
        )
