from rest_framework.generics import CreateAPIView, RetrieveAPIView
import logging
from smtplib import SMTPException

from rest_framework import status
from rest_framework.generics import CreateAPIView, GenericAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from .permissions import IsRegisteredStudent
from .serializers import (
    ClassVaultTokenObtainPairSerializer,
    StudentPasswordResetConfirmSerializer,
    StudentPasswordResetRequestSerializer,
    StudentProfileSerializer,
    StudentRegistrationSerializer,
)


logger = logging.getLogger(__name__)


class StudentRegistrationView(CreateAPIView):
    serializer_class = StudentRegistrationSerializer
    permission_classes = (AllowAny,)


class StudentProfileView(RetrieveUpdateAPIView):
    serializer_class = StudentProfileSerializer
    permission_classes = (IsRegisteredStudent,)

    def get_object(self):
        return self.request.user


class StudentPasswordResetRequestView(GenericAPIView):
    serializer_class = StudentPasswordResetRequestSerializer
    permission_classes = (AllowAny,)

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            serializer.save()
        except (OSError, SMTPException):
            logger.exception("ClassVault password reset email delivery failed.")
            return Response(
                {"detail": "Password reset email is temporarily unavailable. Try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "detail": (
                    "If an active student account uses that email, "
                    "a password reset link has been sent."
                )
            },
            status=status.HTTP_200_OK,
        )


class StudentPasswordResetConfirmView(GenericAPIView):
    serializer_class = StudentPasswordResetConfirmSerializer
    permission_classes = (AllowAny,)

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"detail": "Your password has been reset. You can now sign in."},
            status=status.HTTP_200_OK,
        )


class ClassVaultTokenObtainPairView(TokenObtainPairView):
    serializer_class = ClassVaultTokenObtainPairSerializer
    permission_classes = (AllowAny,)
