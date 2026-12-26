from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .capacity import ensure_student_capacity


User = get_user_model()


class StudentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "date_joined",
        )
        read_only_fields = fields

    def get_full_name(self, user):
        return user.get_full_name().strip()


class StudentRegistrationSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)
    full_name = serializers.CharField(source="get_full_name", read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "password",
            "password_confirm",
            "date_joined",
        )
        read_only_fields = ("id", "full_name", "date_joined")

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "The passwords do not match."}
            )

        user = User(
            username=attrs.get("username"),
            email=attrs.get("email"),
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )
        try:
            validate_password(attrs["password"], user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(
                {"password": list(error.messages)}
            ) from error
        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")
        password = validated_data.pop("password")

        try:
            with transaction.atomic():
                ensure_student_capacity()
                return User.objects.create_user(password=password, **validated_data)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"detail": error.messages}) from error
        except IntegrityError as error:
            raise serializers.ValidationError(
                {"username": "An account with this username already exists."}
            ) from error


class ClassVaultTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        identifier = attrs.get(self.username_field)

        if identifier and "@" in identifier:
            usernames = list(
                User.objects.filter(email__iexact=identifier, is_active=True)
                .order_by("pk")
                .values_list(User.USERNAME_FIELD, flat=True)[:2]
            )
            if len(usernames) == 1:
                attrs[self.username_field] = usernames[0]
            elif len(usernames) > 1:
                raise AuthenticationFailed("Invalid username/email or password.")

        return super().validate(attrs)
