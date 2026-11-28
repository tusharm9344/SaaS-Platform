import uuid

from django.conf import settings
from django.contrib.auth import authenticate
from django.db import transaction
from django.utils.text import slugify

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from organizations.models import Organization, Membership

from .serializers import (
    RegisterSerializer,
    LoginSerializer,
    GoogleAuthSerializer,
    UserSerializer,
)


def create_default_organization(user):
    """Create a personal organization for a newly registered user."""

    base_name = (
        f"{user.first_name}'s Workspace"
        if user.first_name
        else "My Workspace"
    )

    slug = f"{slugify(base_name)}-{uuid.uuid4().hex[:8]}"

    organization = Organization.objects.create(
        name=base_name,
        slug=slug,
    )

    Membership.objects.create(
        user=user,
        organization=organization,
        role="owner",
    )

    return organization


def get_user_response(user):
    token, _ = Token.objects.get_or_create(user=user)

    membership = (
        Membership.objects
        .filter(user=user)
        .select_related("organization")
        .first()
    )

    organization_data = None

    if membership:
        organization_data = {
            "id": str(membership.organization.id),
            "name": membership.organization.name,
            "slug": membership.organization.slug,
            "role": membership.role,
        }

    return {
        "token": token.key,
        "user": UserSerializer(user).data,
        "organization": organization_data,
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        email = data["email"].strip().lower()

        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"detail": "An account with this email already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            user = User(
                email=email,
                first_name=data.get("first_name", ""),
                last_name=data.get("last_name", ""),
            )

            user.set_password(data["password"])
            user.save()

            create_default_organization(user)

        return Response(
            get_user_response(user),
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"].strip().lower()
        password = serializer.validated_data["password"]

        user = authenticate(
            request,
            username=email,
            password=password,
        )

        if user is None:
            return Response(
                {"detail": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        return Response(get_user_response(user))


class GoogleAuthView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        credential = serializer.validated_data["credential"]
        client_id = getattr(settings, "GOOGLE_CLIENT_ID", "")

        if not client_id:
            return Response(
                {"detail": "Google OAuth is not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            payload = id_token.verify_oauth2_token(
                credential,
                google_requests.Request(),
                client_id,
            )
        except ValueError:
            return Response(
                {"detail": "Invalid Google authentication credential."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        email = payload.get("email")

        if (
            not isinstance(email, str)
            or not email.strip()
            or payload.get("email_verified") is not True
        ):
            return Response(
                {"detail": "Google email is not verified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = email.strip().lower()
        first_name = payload.get("given_name") or ""
        last_name = payload.get("family_name") or ""

        with transaction.atomic():
            user = User.objects.filter(
                email__iexact=email
            ).first()

            if user is None:
                user = User(
                    email=email,
                    first_name=first_name,
                    last_name=last_name,
                )

                user.set_unusable_password()
                user.save()

                create_default_organization(user)

            elif not user.is_active:
                return Response(
                    {"detail": "This account is disabled."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        return Response(get_user_response(user))


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(get_user_response(request.user))


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()

        return Response(
            {"detail": "Successfully logged out."},
            status=status.HTTP_200_OK,
        )