from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),

    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/", include("applications.urls")),
    path("api/v1/", include("ingestion.urls")),
    path("api/v1/", include("organizations.urls")),
    path("api/v1/", include("investigations.urls")),

    path("api/v1/incidents/", include("incidents.urls")),
]