from django.test import TestCase
from django.test import TransactionTestCase
from django.db import close_old_connections
from concurrent.futures import ThreadPoolExecutor
import threading
import uuid

# Create your tests here.
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone

from rest_framework.test import APIClient

from organizations.models import Organization
from applications.models import Application, Service, ApplicationAPIKey
from applications.services.api_keys import create_api_key, revoke_api_key

from ingestion.models import ErrorEvent
from incidents.models import Incident


class ErrorIngestionTests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.organization = Organization.objects.create(
            name="Test Organization",
            slug="test-organization",
        )

        self.application = Application.objects.create(
            organization=self.organization,
            name="Test Application",
            slug="test-application",
        )

        self.api_key_record, self.raw_api_key = create_api_key(
            self.application
        )

        self.url = "/api/v1/events/"

        self.payload = {
            "service_name": "api",
            "message": "Database connection failed for user 123",
            "exception_type": "ConnectionError",
            "stack_trace": "ConnectionError: database unavailable",
            "severity": "error",
            "environment": "production",
            "occurred_at": timezone.now().isoformat(),
        }

    def ingest(self, payload=None, api_key=None):
        self.client.credentials(
            HTTP_X_API_KEY=api_key or self.raw_api_key
        )

        return self.client.post(
            self.url,
            payload or self.payload,
            format="json",
        )

    def test_valid_event_is_ingested(self):
        with patch(
            "ingestion.views.investigate_incident_task.delay"
        ) as mock_task:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.ingest()

        self.assertEqual(response.status_code, 201)

        self.assertEqual(ErrorEvent.objects.count(), 1)
        self.assertEqual(Incident.objects.count(), 1)
        self.assertEqual(Service.objects.count(), 1)

        event = ErrorEvent.objects.first()

        self.assertEqual(event.application, self.application)
        self.assertEqual(event.service.name, "api")
        self.assertIsNotNone(event.incident)

        mock_task.assert_called_once_with(
            str(event.incident.id)
        )

    def test_invalid_api_key_is_rejected(self):
        response = self.ingest(api_key="invalid-key")

        self.assertEqual(response.status_code, 401)
        self.assertEqual(ErrorEvent.objects.count(), 0)

    def test_revoked_api_key_is_rejected(self):
        revoke_api_key(self.api_key_record)

        response = self.ingest()

        self.assertEqual(response.status_code, 401)
        self.assertEqual(ErrorEvent.objects.count(), 0)

    def test_inactive_application_is_rejected(self):
        self.application.is_active = False
        self.application.save(update_fields=["is_active"])

        response = self.ingest()

        self.assertEqual(response.status_code, 403)
        self.assertEqual(ErrorEvent.objects.count(), 0)

    def test_empty_message_is_rejected(self):
        payload = {
            **self.payload,
            "message": "",
        }

        response = self.ingest(payload)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(ErrorEvent.objects.count(), 0)

    def test_empty_service_name_is_rejected(self):
        payload = {
            **self.payload,
            "service_name": "   ",
        }

        response = self.ingest(payload)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(ErrorEvent.objects.count(), 0)

    def test_sensitive_data_is_redacted_before_storage(self):
        payload = {
            **self.payload,
            "message": "Database failed password=supersecret123",
            "stack_trace": (
                "Authorization: Bearer my-secret-token"
            ),
        }

        response = self.ingest(payload)

        self.assertEqual(response.status_code, 201)

        event = ErrorEvent.objects.first()

        self.assertNotIn("supersecret123", event.message)
        self.assertNotIn("my-secret-token", event.stack_trace)

        self.assertIn("[REDACTED]", event.message)
        self.assertIn("[REDACTED]", event.stack_trace)

    def test_existing_service_is_reused(self):
        Service.objects.create(
            application=self.application,
            name="api",
            environment="production",
        )

        response = self.ingest()

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Service.objects.count(), 1)

    def test_similar_errors_are_grouped_into_one_incident(self):
        first_response = self.ingest()

        second_payload = {
            **self.payload,
            "message": "Database connection failed for user 456",
        }

        second_response = self.ingest(second_payload)

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 201)

        self.assertEqual(Incident.objects.count(), 1)
        self.assertEqual(ErrorEvent.objects.count(), 2)

        incident = Incident.objects.first()

        self.assertEqual(incident.occurrence_count, 2)

        self.assertEqual(
            first_response.data["incident_id"],
            second_response.data["incident_id"],
        )

    def test_repeated_event_id_is_duplicate_without_count_increment(self):
        event_id = str(uuid.uuid4())
        payload = {**self.payload, "event_id": event_id}

        with patch(
            "ingestion.views.investigate_incident_task.delay"
        ) as mock_task:
            with self.captureOnCommitCallbacks(execute=True):
                first_response = self.ingest(payload)
                second_response = self.ingest(payload)

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 200)
        self.assertTrue(second_response.data["duplicate"])
        self.assertEqual(
            second_response.data["event_id"],
            event_id,
        )
        self.assertEqual(
            second_response.data["incident_id"],
            first_response.data["incident_id"],
        )
        self.assertEqual(ErrorEvent.objects.count(), 1)
        incident = Incident.objects.get()
        self.assertEqual(incident.occurrence_count, 1)
        mock_task.assert_called_once()

    def test_separate_event_ids_with_identical_messages_are_separate(self):
        first_payload = {
            **self.payload,
            "event_id": str(uuid.uuid4()),
        }
        second_payload = {
            **self.payload,
            "event_id": str(uuid.uuid4()),
        }

        first_response = self.ingest(first_payload)
        second_response = self.ingest(second_payload)

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 201)
        self.assertEqual(ErrorEvent.objects.count(), 2)
        incident = Incident.objects.get()
        self.assertEqual(incident.occurrence_count, 2)

    def test_identical_event_id_in_different_tenants_is_not_shared(self):
        event_id = str(uuid.uuid4())
        first_payload = {
            **self.payload,
            "event_id": event_id,
        }

        second_organization = Organization.objects.create(
            name="Second Organization",
            slug="second-organization",
        )
        second_application = Application.objects.create(
            organization=second_organization,
            name="Second Application",
            slug="second-application",
        )
        second_key, second_raw_key = create_api_key(
            second_application
        )
        second_payload = {
            **self.payload,
            "event_id": event_id,
        }

        first_response = self.ingest(first_payload)
        second_response = self.ingest(
            second_payload,
            api_key=second_raw_key,
        )

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 201)
        self.assertEqual(ErrorEvent.objects.count(), 2)
        self.assertEqual(
            first_response.data["incident_id"]
            != second_response.data["incident_id"],
            True,
        )


class ConcurrentErrorIngestionTests(TransactionTestCase):

    def setUp(self):
        self.organization = Organization.objects.create(
            name="Concurrent Organization",
            slug="concurrent-organization",
        )
        self.application = Application.objects.create(
            organization=self.organization,
            name="Concurrent Application",
            slug="concurrent-application",
        )
        self.api_key_record, self.raw_api_key = create_api_key(
            self.application
        )
        Service.objects.create(
            application=self.application,
            name="api",
            environment="production",
        )
        self.event_id = str(uuid.uuid4())
        self.payload = {
            "event_id": self.event_id,
            "service_name": "api",
            "message": "Concurrent duplicate",
            "exception_type": "RuntimeError",
            "stack_trace": "",
            "severity": "error",
            "environment": "production",
            "occurred_at": timezone.now().isoformat(),
        }

    def test_concurrent_duplicate_submissions_create_one_event(self):
        barrier = threading.Barrier(6)

        def submit(_):
            barrier.wait()
            client = APIClient()
            client.credentials(
                HTTP_X_API_KEY=self.raw_api_key
            )
            try:
                return client.post(
                    "/api/v1/events/",
                    self.payload,
                    format="json",
                ).status_code
            finally:
                close_old_connections()

        with patch(
            "ingestion.views.investigate_incident_task.delay"
        ):
            with ThreadPoolExecutor(max_workers=6) as executor:
                statuses = list(executor.map(submit, range(6)))

        self.assertIn(201, statuses)
        self.assertEqual(set(statuses), {200, 201})
        self.assertEqual(ErrorEvent.objects.count(), 1)
        incident = Incident.objects.get()
        self.assertEqual(incident.occurrence_count, 1)