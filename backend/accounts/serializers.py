from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .capacity import ensure_student_capacity
from .models import StudentProfile


User = get_user_model()


class StudentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    roll_number = serializers.CharField(source="username", read_only=True)
    year = serializers.SerializerMethodField()
    section = serializers.SerializerMethodField()
    admission_year = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "roll_number",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "year",
            "section",
            "admission_year",
            "date_joined",
        )
        read_only_fields = fields

    def get_full_name(self, user):
        return user.get_full_name().strip()

    def get_year(self, user):
        return self._get_student_profile_value(user, "year")

    def get_section(self, user):
        return self._get_student_profile_value(user, "section")

    def get_admission_year(self, user):
        return self._get_student_profile_value(user, "admission_year")

    @staticmethod
    def _get_student_profile_value(user, field):
        try:
            return getattr(user.student_profile, field)
        except StudentProfile.DoesNotExist:
            return None


class StudentRegistrationSerializer(serializers.ModelSerializer):
    roll_number = serializers.CharField(source="username", max_length=150)
    email = serializers.EmailField(required=True)
    year = serializers.ChoiceField(choices=StudentProfile.Year.choices, write_only=True)
    section = serializers.ChoiceField(choices=StudentProfile.Section.choices, write_only=True)
    admission_year = serializers.IntegerField(
        write_only=True,
        min_value=1900,
        max_value=2100,
    )
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)
    full_name = serializers.CharField(source="get_full_name", read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "roll_number",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "year",
            "section",
            "admission_year",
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

    def validate_roll_number(self, value):
        roll_number = value.strip()
        if not roll_number:
            raise serializers.ValidationError("A roll number is required.")
        if User.objects.filter(username__iexact=roll_number).exists():
            raise serializers.ValidationError("An account with this roll number already exists.")
        return roll_number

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
        student_profile_data = {
            field: validated_data.pop(field)
            for field in ("year", "section", "admission_year")
        }

        try:
            with transaction.atomic():
                ensure_student_capacity()
                user = User.objects.create_user(password=password, **validated_data)
                StudentProfile.objects.create(user=user, **student_profile_data)
                return user
        except DjangoValidationError as error:
            raise serializers.ValidationError({"detail": error.messages}) from error
        except IntegrityError as error:
            raise serializers.ValidationError(
                {"roll_number": "An account with this roll number already exists."}
            ) from error


class ClassVaultTokenObtainPairSerializer(TokenObtainPairSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields[self.username_field].required = False
        self.fields["roll_number"] = serializers.CharField(required=False, write_only=True)

    def validate(self, attrs):
        roll_number = attrs.pop("roll_number", None)
        identifier = roll_number or attrs.get(self.username_field)
        if not identifier:
            raise AuthenticationFailed("A roll number and password are required.")
        attrs[self.username_field] = identifier

        return super().validate(attrs)
