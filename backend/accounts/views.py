from rest_framework.generics import CreateAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.views import TokenObtainPairView

from .permissions import IsRegisteredStudent
from .serializers import (
    ClassVaultTokenObtainPairSerializer,
    StudentProfileSerializer,
    StudentRegistrationSerializer,
)


class StudentRegistrationView(CreateAPIView):
    serializer_class = StudentRegistrationSerializer
    permission_classes = (AllowAny,)


class StudentProfileView(RetrieveAPIView):
    serializer_class = StudentProfileSerializer
    permission_classes = (IsRegisteredStudent,)

    def get_object(self):
        return self.request.user


class ClassVaultTokenObtainPairView(TokenObtainPairView):
    serializer_class = ClassVaultTokenObtainPairSerializer
    permission_classes = (AllowAny,)
