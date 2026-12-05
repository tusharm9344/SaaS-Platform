from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from organizations.models import AIProviderConfig, Membership, Organization


@override_settings(SECURE_SSL_REDIRECT=False)
class OrganizationCreationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            email="organization-creator@example.com",
            password="strong-password-123",
        )
        token = Token.objects.create(user=self.user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}",
        )
        self.url = reverse("organization-list")

    def test_creates_organization_with_normalized_code_and_owner_membership(
        self,
    ):
        response = self.client.post(
            self.url,
            {"name": "Acme Operations", "code": "  acme-ops  "},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        organization = Organization.objects.get(slug="ACME-OPS")
        membership = Membership.objects.get(user=self.user)
        self.assertEqual(organization.name, "Acme Operations")
        self.assertEqual(membership.organization, organization)
        self.assertEqual(membership.role, Membership.Role.OWNER)
        self.assertEqual(
            response.data,
            {
                "id": str(organization.id),
                "name": organization.name,
                "slug": "ACME-OPS",
                "role": Membership.Role.OWNER,
            },
        )

    def test_rejects_duplicate_code_case_insensitively(self):
        Organization.objects.create(
            name="Existing",
            slug="existing-code",
        )

        response = self.client.post(
            self.url,
            {"name": "Another", "code": "EXISTING-CODE"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Membership.objects.filter(user=self.user).exists())

    def test_rejects_missing_required_fields(self):
        for data in ({}, {"name": "Missing Code"}, {"code": "MISSING-NAME"}):
            with self.subTest(data=data):
                response = self.client.post(self.url, data, format="json")
                self.assertEqual(response.status_code, 400)

        self.assertFalse(Organization.objects.exists())

    def test_rejects_unauthenticated_request(self):
        self.client.credentials()

        response = self.client.post(
            self.url,
            {"name": "Acme", "code": "ACME"},
            format="json",
        )

        self.assertEqual(response.status_code, 401)
        self.assertFalse(Organization.objects.exists())

    def test_prevents_user_from_creating_a_second_organization(self):
        first_response = self.client.post(
            self.url,
            {"name": "First", "code": "FIRST"},
            format="json",
        )
        second_response = self.client.post(
            self.url,
            {"name": "Second", "code": "SECOND"},
            format="json",
        )

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 409)
        self.assertEqual(Membership.objects.filter(user=self.user).count(), 1)

    def test_does_not_accept_frontend_organization_ownership(self):
        other_organization = Organization.objects.create(
            name="Other Organization",
            slug="other-organization",
        )

        response = self.client.post(
            self.url,
            {
                "name": "My Organization",
                "code": "MY-ORGANIZATION",
                "organization_id": str(other_organization.id),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        membership = Membership.objects.get(user=self.user)
        self.assertNotEqual(membership.organization, other_organization)
        self.assertEqual(membership.organization.slug, "MY-ORGANIZATION")


@override_settings(SECURE_SSL_REDIRECT=False)
class AIProviderConfigRoleAuthorizationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organization = Organization.objects.create(
            name="AI Configuration Organization",
            slug="ai-configuration-organization",
        )
        self.config = AIProviderConfig.objects.create(
            organization=self.organization,
            provider="groq",
            model_name="groq/openai/gpt-oss-120b",
            encrypted_api_key="encrypted-test-key",
        )
        self.url = reverse(
            "ai-provider-config",
            kwargs={"organization_id": self.organization.id},
        )
        self.user_number = 0

    def authenticate_with_role(self, role):
        self.user_number += 1
        user = get_user_model().objects.create_user(
            email=f"ai-config-{self.user_number}@example.com",
            password="strong-password-123",
        )
        Membership.objects.create(
            user=user,
            organization=self.organization,
            role=role,
        )
        token = Token.objects.create(user=user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

    def assert_role_can_retrieve_and_update(self, role):
        self.authenticate_with_role(role)

        get_response = self.client.get(self.url)
        self.assertEqual(get_response.status_code, 200)
        self.assertTrue(get_response.data["configured"])

        put_response = self.client.put(
            self.url,
            {
                "provider": "openai",
                "model_name": "gpt-4o",
                "api_base": "https://api.example.com",
                "is_enabled": False,
            },
            format="json",
        )

        self.assertEqual(put_response.status_code, 200)
        self.assertEqual(put_response.data["provider"], "openai")
        self.assertEqual(put_response.data["model_name"], "gpt-4o")
        self.assertFalse(put_response.data["is_enabled"])

    def test_owner_can_retrieve_and_update_for_upper_and_lowercase_roles(self):
        for role in ("OWNER", Membership.Role.OWNER):
            with self.subTest(role=role):
                self.assert_role_can_retrieve_and_update(role)

    def test_admin_can_retrieve_and_update_for_upper_and_lowercase_roles(self):
        for role in ("ADMIN", Membership.Role.ADMIN):
            with self.subTest(role=role):
                self.assert_role_can_retrieve_and_update(role)

    def test_member_cannot_update_for_upper_or_lowercase_role(self):
        for role in ("MEMBER", Membership.Role.MEMBER):
            with self.subTest(role=role):
                self.authenticate_with_role(role)

                response = self.client.put(
                    self.url,
                    {
                        "provider": "openai",
                        "model_name": "gpt-4o",
                        "is_enabled": False,
                    },
                    format="json",
                )

                self.assertEqual(response.status_code, 403)

        self.config.refresh_from_db()
        self.assertEqual(self.config.provider, "groq")
        self.assertTrue(self.config.is_enabled)
