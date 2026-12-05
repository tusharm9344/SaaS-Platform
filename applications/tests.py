from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from applications.models import (
    Application,
    Service,
    DiscoveredContainer,
    DiscoveryAgent,
)
from incidents.models import Incident
from applications.models import Application
from applications.services.api_keys import (
    create_api_key,
    verify_api_key,
    revoke_api_key,
)
from organizations.models import Membership, Organization


class ApplicationCreationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organization = Organization.objects.create(
            name="Application Organization",
            slug="application-organization",
        )
        self.user = get_user_model()(
            email="application-owner@example.com",
        )
        self.user.set_password("strong-password-123")
        self.user.save()
        self.membership = Membership.objects.create(
            user=self.user,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )
        token = Token.objects.create(user=self.user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

    def test_blank_optional_slug_uses_slugified_application_name(self):
        response = self.client.post(
            "/api/v1/applications/",
            {
                "organization_id": str(self.organization.id),
                "name": "Payment API",
                "slug": "",
                "description": "",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["slug"], "payment-api")
        self.assertTrue(
            Application.objects.filter(
                organization=self.organization,
                slug="payment-api",
            ).exists()
        )

    def test_owner_with_uppercase_role_can_create_application(self):
        self.membership.role = "OWNER"
        self.membership.save(update_fields=["role"])

        response = self.client.post(
            "/api/v1/applications/",
            {
                "organization_id": str(self.organization.id),
                "name": "Owner Application",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            Application.objects.filter(
                organization=self.organization,
                slug="owner-application",
            ).exists()
        )

    def test_member_cannot_create_application(self):
        self.membership.role = Membership.Role.MEMBER
        self.membership.save(update_fields=["role"])

        response = self.client.post(
            "/api/v1/applications/",
            {
                "organization_id": str(self.organization.id),
                "name": "Member Application",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(Application.objects.exists())


class ServiceDetailAuthorizationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organization = Organization.objects.create(
            name="Service Organization",
            slug="service-organization",
        )
        self.application = Application.objects.create(
            organization=self.organization,
            name="Service Application",
            slug="service-application",
        )
        self.service = Service.objects.create(
            application=self.application,
            name="Payments",
            environment="production",
        )
        self.url = f"/api/v1/services/{self.service.id}/"

    def authenticate_as(self, role=None):
        user = get_user_model()(
            email=f"service-{role or 'external'}@example.com",
        )
        user.set_password("strong-password-123")
        user.save()

        if role:
            Membership.objects.create(
                user=user,
                organization=self.organization,
                role=role,
            )

        token = Token.objects.create(user=user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

    def assert_service_status_can_be_changed(self, role):
        self.authenticate_as(role)

        for is_active in (False, True):
            with self.subTest(is_active=is_active):
                response = self.client.patch(
                    self.url,
                    {"is_active": is_active},
                    format="json",
                )

                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data["is_active"], is_active)
                self.service.refresh_from_db()
                self.assertEqual(self.service.is_active, is_active)

    def test_owner_can_activate_and_deactivate_service(self):
        self.assert_service_status_can_be_changed(Membership.Role.OWNER)

    def test_admin_can_activate_and_deactivate_service(self):
        self.assert_service_status_can_be_changed(Membership.Role.ADMIN)

    def test_member_cannot_update_service(self):
        self.authenticate_as(Membership.Role.MEMBER)

        response = self.client.patch(
            self.url,
            {"is_active": False},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertIn("permission", response.data["error"])
        self.service.refresh_from_db()
        self.assertTrue(self.service.is_active)

    def test_user_outside_organization_cannot_access_service(self):
        self.authenticate_as()

        response = self.client.patch(
            self.url,
            {"is_active": False},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        self.service.refresh_from_db()
        self.assertTrue(self.service.is_active)

    def test_invalid_is_active_values_return_bad_request(self):
        self.authenticate_as(Membership.Role.OWNER)

        for data in (
            {},
            {"is_active": "false"},
            {"is_active": 1},
            {"is_active": None},
        ):
            with self.subTest(data=data):
                response = self.client.patch(
                    self.url,
                    data,
                    format="json",
                )

                self.assertEqual(response.status_code, 400)


class ContainerMonitoringAuthorizationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organization = Organization.objects.create(
            name="Container Monitoring Organization",
            slug="container-monitoring-organization",
        )
        self.application = Application.objects.create(
            organization=self.organization,
            name="Container Monitoring Application",
            slug="container-monitoring-application",
        )
        self.service = Service.objects.create(
            application=self.application,
            name="api",
            environment="production",
        )
        self.container = DiscoveredContainer.objects.create(
            application=self.application,
            service=self.service,
            container_id="monitoring-container",
            name="api-1",
            image="api:latest",
            status="running",
        )
        self.url = (
            f"/api/v1/containers/{self.container.id}/monitoring/"
        )

    def authenticate_as(self, role=None):
        user = get_user_model()(
            email=f"container-monitoring-{role or 'external'}@example.com",
        )
        user.set_password("strong-password-123")
        user.save()

        if role:
            Membership.objects.create(
                user=user,
                organization=self.organization,
                role=role,
            )

        token = Token.objects.create(user=user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

    def test_owner_can_disable_and_reenable_container_monitoring(self):
        self.authenticate_as(Membership.Role.OWNER)

        for is_monitored in (False, True):
            with self.subTest(is_monitored=is_monitored):
                response = self.client.patch(
                    self.url,
                    {"is_monitored": is_monitored},
                    format="json",
                )

                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    response.data["is_monitored"],
                    is_monitored,
                )
                self.container.refresh_from_db()
                self.assertEqual(
                    self.container.is_monitored,
                    is_monitored,
                )

    def test_user_outside_organization_cannot_modify_container(self):
        self.authenticate_as()

        response = self.client.patch(
            self.url,
            {"is_monitored": False},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        self.container.refresh_from_db()
        self.assertTrue(self.container.is_monitored)

    def test_member_cannot_modify_container_monitoring(self):
        self.authenticate_as(Membership.Role.MEMBER)

        response = self.client.patch(
            self.url,
            {"is_monitored": False},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.container.refresh_from_db()
        self.assertTrue(self.container.is_monitored)

    def test_monitoring_status_requires_a_boolean(self):
        self.authenticate_as(Membership.Role.ADMIN)

        for value in ("false", 1, None):
            with self.subTest(value=value):
                response = self.client.patch(
                    self.url,
                    {"is_monitored": value},
                    format="json",
                )
                self.assertEqual(response.status_code, 400)

    def test_container_list_includes_disabled_containers(self):
        self.authenticate_as(Membership.Role.OWNER)
        self.container.is_monitored = False
        self.container.save(update_fields=["is_monitored"])

        response = self.client.get("/api/v1/containers/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["containers"]), 1)
        self.assertFalse(response.data["containers"][0]["is_monitored"])


class ApplicationAPIKeyTests(TestCase):
    def setUp(self):
        self.organization = Organization.objects.create(
            name="Test Organization",
            slug="test-organization",
        )

        self.application = Application.objects.create(
            organization=self.organization,
            name="Test Application",
            slug="test-application",
        )

    def test_created_key_is_valid(self):
        api_key, raw_key = create_api_key(self.application)

        verified_key = verify_api_key(raw_key)

        self.assertIsNotNone(verified_key)
        self.assertEqual(verified_key.id, api_key.id)

    def test_invalid_key_is_rejected(self):
        result = verify_api_key("rca_live_invalid_key")

        self.assertIsNone(result)

    def test_revoked_key_is_rejected(self):
        api_key, raw_key = create_api_key(self.application)

        revoke_api_key(api_key)

        result = verify_api_key(raw_key)

        self.assertIsNone(result)

    def test_plaintext_key_is_not_stored(self):
        api_key, raw_key = create_api_key(self.application)

        self.assertNotEqual(api_key.key_hash, raw_key)
        self.assertEqual(len(api_key.key_hash), 64)
class ContainerDiscoveryTests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.organization = Organization.objects.create(
            name="Discovery Organization",
            slug="discovery-organization",
        )

        self.application = Application.objects.create(
            organization=self.organization,
            name="Discovery Application",
            slug="discovery-application",
        )

        self.api_key, self.raw_key = create_api_key(
            self.application
        )

        self.url = "/api/v1/containers/discover/"

        self.payload = {
            "agent_id": "test-agent-1",
            "hostname": "test-host",
            "containers": [
                {
                    "container_id": "container-1",
                    "name": "api-1",
                    "image": "api:latest",
                    "status": "running",
                    "health_status": "healthy",
                    "service_name": "api",
                    "environment": "production",
                    "cpu_percent": 30,
                    "memory_usage": 100000000,
                    "memory_limit": 200000000,
                    "memory_percent": 50,
                    "labels": {},
                }
            ],
        }

    def discover(self, payload=None):
        self.client.credentials(
            HTTP_X_API_KEY=self.raw_key
        )

        return self.client.post(
            self.url,
            payload or self.payload,
            format="json",
        )

    def test_valid_container_discovery(self):
        response = self.discover()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["discovered"], 1)

        self.assertEqual(
            DiscoveredContainer.objects.count(),
            1,
        )

        container = DiscoveredContainer.objects.first()

        self.assertEqual(container.name, "api-1")
        self.assertEqual(container.status, "running")
        self.assertEqual(container.health_status, "healthy")
        self.assertEqual(container.cpu_percent, 30)
        self.assertEqual(container.memory_percent, 50)
        self.assertTrue(container.is_monitored)

    def test_discovery_preserves_disabled_monitoring_preference(self):
        self.discover()
        container = DiscoveredContainer.objects.get()
        container.is_monitored = False
        container.save(update_fields=["is_monitored"])

        response = self.discover()

        self.assertEqual(response.status_code, 200)
        container.refresh_from_db()
        self.assertFalse(container.is_monitored)

    def test_reenabled_container_is_monitored_on_next_discovery(self):
        payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "cpu_percent": 90,
                }
            ],
        }

        container = DiscoveredContainer.objects.create(
            application=self.application,
            service=Service.objects.create(
                application=self.application,
                name="api",
                environment="production",
            ),
            container_id="container-1",
            name="api-1",
            image="api:latest",
            status="running",
            is_monitored=False,
        )

        self.discover(payload)
        self.assertFalse(
            Incident.objects.filter(service=container.service).exists()
        )

        container.is_monitored = True
        container.save(update_fields=["is_monitored"])

        response = self.discover(payload)

        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            Incident.objects.filter(
                service=container.service,
                title__startswith="High CPU usage",
            ).exists()
        )

    def test_discovery_does_not_reactivate_disabled_service(self):
        self.discover()
        service = Service.objects.get()
        service.is_active = False
        service.save(update_fields=["is_active"])

        response = self.discover()

        self.assertEqual(response.status_code, 200)
        service.refresh_from_db()
        self.assertFalse(service.is_active)

    def test_invalid_api_key_is_rejected(self):
        self.client.credentials(
            HTTP_X_API_KEY="invalid-key"
        )

        response = self.client.post(
            self.url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_missing_agent_id_is_rejected(self):
        payload = {
            **self.payload,
            "agent_id": "",
        }

        response = self.discover(payload)

        self.assertEqual(response.status_code, 400)

    def test_empty_container_list_is_accepted(self):
        payload = {
            **self.payload,
            "containers": [],
        }

        response = self.discover(payload)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["discovered"], 0)

    def test_high_cpu_creates_incident(self):
        payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "cpu_percent": 90,
                }
            ],
        }

        response = self.discover(payload)

        self.assertEqual(response.status_code, 200)

        self.assertTrue(
            Incident.objects.filter(
                title__startswith="High CPU usage"
            ).exists()
        )

    def test_high_memory_creates_incident(self):
        payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "memory_percent": 95,
                }
            ],
        }

        response = self.discover(payload)

        self.assertEqual(response.status_code, 200)

        self.assertTrue(
            Incident.objects.filter(
                title__startswith="High memory usage"
            ).exists()
        )

    def test_unhealthy_container_creates_incident(self):
        payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "health_status": "unhealthy",
                }
            ],
        }

        response = self.discover(payload)

        self.assertEqual(response.status_code, 200)

        self.assertTrue(
            Incident.objects.filter(
                title__startswith="Container unhealthy"
            ).exists()
        )

    def test_stopped_container_creates_incident(self):
        payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "status": "exited",
                }
            ],
        }

        response = self.discover(payload)

        self.assertEqual(response.status_code, 200)

        self.assertTrue(
            Incident.objects.filter(
                title__startswith="Container stopped"
            ).exists()
        )

    def test_repeated_discovery_does_not_duplicate_incidents(self):
        payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "cpu_percent": 90,
                }
            ],
        }

        self.discover(payload)
        self.discover(payload)

        self.assertEqual(
            Incident.objects.filter(
                title__startswith="High CPU usage"
            ).count(),
            1,
        )

    def test_healthy_recovery_resolves_incident(self):
        unhealthy_payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "health_status": "unhealthy",
                }
            ],
        }

        self.discover(unhealthy_payload)

        incident = Incident.objects.get(
            title__startswith="Container unhealthy"
        )

        healthy_payload = {
            **self.payload,
            "containers": [
                {
                    **self.payload["containers"][0],
                    "health_status": "healthy",
                }
            ],
        }

        self.discover(healthy_payload)

        incident.refresh_from_db()

        self.assertEqual(
            incident.status,
            Incident.Status.RESOLVED,
        )
