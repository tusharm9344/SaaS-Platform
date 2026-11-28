from unittest.mock import patch

from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import User
from organizations.models import Membership, Organization


@override_settings(GOOGLE_CLIENT_ID="test-client-id")
class GoogleAuthTests(APITestCase):
    def test_google_auth_url(self):
        self.assertEqual(reverse("google-auth"), "/api/v1/auth/google/")
        self.assertEqual(reverse("current-user"), "/api/v1/auth/me/")
        self.assertEqual(reverse("logout"), "/api/v1/auth/logout/")

    def test_password_registration_creates_workspace_and_token(self):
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
        self.assertTrue(Membership.objects.filter(user=user).exists())

    def test_password_login_returns_authentication_token(self):
        user = User(email="password-user@example.com")
        user.set_password("strong-password-123")
        user.save()

        response = self.client.post(
            reverse("login"),
            {
                "email": "PASSWORD-USER@example.com",
                "password": "strong-password-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["token"])
        self.assertEqual(response.data["user"]["id"], str(user.id))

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
    def test_creates_user_workspace_and_token(self, verify_token):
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
        membership = Membership.objects.get(user=user)
        self.assertEqual(membership.role, Membership.Role.OWNER)
        self.assertTrue(Token.objects.filter(user=user).exists())
        self.assertEqual(response.data["user"]["first_name"], "New")
        self.assertEqual(
            response.data["organization"]["id"],
            str(membership.organization_id),
        )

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
