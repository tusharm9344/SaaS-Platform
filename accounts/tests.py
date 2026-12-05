from unittest.mock import patch

from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import User
from organizations.models import Membership, Organization


class CustomUserManagerTests(TestCase):
    def test_create_user_normalizes_email_and_hashes_password(self):
        user = User.objects.create_user(
            email="developer@EXAMPLE.COM",
            password="strong-password-123",
        )

        self.assertEqual(user.email, "developer@example.com")
        self.assertNotEqual(user.password, "strong-password-123")
        self.assertTrue(user.check_password("strong-password-123"))
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)

    def test_create_superuser_sets_flags_and_hashes_password(self):
        user = User.objects.create_superuser(
            email="admin@EXAMPLE.COM",
            password="strong-password-123",
        )

        self.assertEqual(user.email, "admin@example.com")
        self.assertTrue(user.is_staff)
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.check_password("strong-password-123"))

    def test_create_superuser_rejects_non_staff_user(self):
        with self.assertRaisesMessage(
            ValueError,
            "Superuser must have is_staff=True.",
        ):
            User.objects.create_superuser(
                email="not-staff@example.com",
                password="strong-password-123",
                is_staff=False,
            )

    def test_create_superuser_rejects_non_superuser(self):
        with self.assertRaisesMessage(
            ValueError,
            "Superuser must have is_superuser=True.",
        ):
            User.objects.create_superuser(
                email="not-superuser@example.com",
                password="strong-password-123",
                is_superuser=False,
            )


@override_settings(
    GOOGLE_CLIENT_ID="test-client-id",
    SECURE_SSL_REDIRECT=False,
)
class GoogleAuthTests(APITestCase):
    def test_google_auth_url(self):
        self.assertEqual(reverse("google-auth"), "/api/v1/auth/google/")
        self.assertEqual(reverse("current-user"), "/api/v1/auth/me/")
        self.assertEqual(reverse("logout"), "/api/v1/auth/logout/")

    def test_password_registration_creates_token_without_organization(self):
        response = self.client.post(
            reverse("register"),
            {
                "email": "new-password-user@example.com",
                "password": "strong-password-123",
                "first_name": "New",
                "last_name": "User",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="new-password-user@example.com")
        self.assertTrue(user.check_password("strong-password-123"))
        self.assertTrue(Token.objects.filter(user=user).exists())
        self.assertFalse(Membership.objects.filter(user=user).exists())
        self.assertIsNone(response.data["organization"])

    def test_password_login_returns_authentication_token(self):
        user = User(email="Case.User@example.com")
        user.set_password("strong-password-123")
        user.save()

        response = self.client.post(
            reverse("login"),
            {
                "email": "case.user@EXAMPLE.COM",
                "password": "strong-password-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["token"])
        self.assertEqual(
            set(response.data),
            {"token", "user", "organization"},
        )
        self.assertEqual(
            response.data["token"],
            Token.objects.get(user=user).key,
        )
        self.assertEqual(response.data["user"]["id"], str(user.id))

    def test_password_login_preserves_leading_and_trailing_whitespace(self):
        password = "  password-with-boundary-spaces  "
        user = User.objects.create_user(
            email="whitespace-password@example.com",
            password=password,
        )

        self.assertTrue(user.check_password(password))

        response = self.client.post(
            reverse("login"),
            {
                "email": user.email,
                "password": password,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_password_login_ignores_invalid_stored_authentication_token(self):
        user = User.objects.create_user(
            email="stale-token-user@example.com",
            password="strong-password-123",
        )
        self.client.credentials(
            HTTP_AUTHORIZATION="Token deliberately-invalid",
        )

        response = self.client.post(
            reverse("login"),
            {
                "email": user.email,
                "password": "strong-password-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_password_login_rejects_incorrect_password(self):
        User.objects.create_user(
            email="password-user@example.com",
            password="strong-password-123",
        )

        response = self.client.post(
            reverse("login"),
            {
                "email": "password-user@example.com",
                "password": "incorrect-password",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_password_login_rejects_unknown_email(self):
        response = self.client.post(
            reverse("login"),
            {
                "email": "unknown@example.com",
                "password": "strong-password-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_password_login_rejects_inactive_user(self):
        User.objects.create_user(
            email="inactive-user@example.com",
            password="strong-password-123",
            is_active=False,
        )

        response = self.client.post(
            reverse("login"),
            {
                "email": "inactive-user@example.com",
                "password": "strong-password-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_revokes_token_and_current_user_access(self):
        user = User(email="logout-user@example.com")
        user.set_password("strong-password-123")
        user.save()
        token = Token.objects.create(user=user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

        current_user_response = self.client.get(reverse("current-user"))
        logout_response = self.client.post(reverse("logout"))
        after_logout_response = self.client.get(reverse("current-user"))

        self.assertEqual(
            current_user_response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(logout_response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            after_logout_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertFalse(Token.objects.filter(user=user).exists())

    @patch("accounts.views.id_token.verify_oauth2_token")
    def test_creates_user_without_organization_and_returns_token(self, verify_token):
        verify_token.return_value = {
            "email": "new-user@example.com",
            "email_verified": True,
            "given_name": "New",
            "family_name": "User",
        }

        response = self.client.post(
            reverse("google-auth"),
            {"credential": "valid-credential"},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user = User.objects.get(email="new-user@example.com")
        self.assertFalse(Membership.objects.filter(user=user).exists())
        self.assertTrue(Token.objects.filter(user=user).exists())
        self.assertEqual(response.data["user"]["first_name"], "New")
        self.assertIsNone(response.data["organization"])

    @patch("accounts.views.id_token.verify_oauth2_token")
    def test_reuses_existing_account(self, verify_token):
        user = User(
            email="existing@example.com",
            first_name="Existing",
        )
        user.set_unusable_password()
        user.save()

        organization = Organization.objects.create(
            name="Existing Workspace",
            slug="existing-workspace",
        )
        Membership.objects.create(
            user=user,
            organization=organization,
            role=Membership.Role.OWNER,
        )

        verify_token.return_value = {
            "email": "EXISTING@example.com",
            "email_verified": True,
        }

        response = self.client.post(
            reverse("google-auth"),
            {"credential": "valid-credential"},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(Organization.objects.count(), 1)
        self.assertEqual(response.data["user"]["id"], str(user.id))

    @patch("accounts.views.id_token.verify_oauth2_token")
    def test_rejects_unverified_email(self, verify_token):
        verify_token.return_value = {
            "email": "unverified@example.com",
            "email_verified": False,
        }

        response = self.client.post(
            reverse("google-auth"),
            {"credential": "valid-credential"},
            content_type="application/json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(User.objects.exists())

    @patch("accounts.views.id_token.verify_oauth2_token")
    def test_rejects_invalid_credential(self, verify_token):
        verify_token.side_effect = ValueError

        response = self.client.post(
            reverse("google-auth"),
            {"credential": "invalid-credential"},
            content_type="application/json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertFalse(User.objects.exists())
