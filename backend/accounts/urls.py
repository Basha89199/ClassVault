from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    ClassVaultTokenObtainPairView,
    StudentPasswordResetConfirmView,
    StudentPasswordResetRequestView,
    StudentProfileView,
    StudentRegistrationView,
)


urlpatterns = [
    path("accounts/register/", StudentRegistrationView.as_view(), name="student-register"),
    path("accounts/me/", StudentProfileView.as_view(), name="student-profile"),
    path(
        "accounts/password-reset/",
        StudentPasswordResetRequestView.as_view(),
        name="student-password-reset",
    ),
    path(
        "accounts/password-reset/confirm/",
        StudentPasswordResetConfirmView.as_view(),
        name="student-password-reset-confirm",
    ),
    path("token/", ClassVaultTokenObtainPairView.as_view(), name="token-obtain-pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
]
