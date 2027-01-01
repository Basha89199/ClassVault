from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .capacity import ensure_student_capacity
from .models import StudentProfile


User = get_user_model()
MAX_PROFILE_PICTURE_BYTES = 4096


class StudentProfilePictureField(serializers.ImageField):
    def to_internal_value(self, data):
        if getattr(data, "size", 0) > MAX_PROFILE_PICTURE_BYTES:
            raise serializers.ValidationError(
                "Profile pictures must be 4 KB (4096 bytes) or smaller."
            )
        extension = getattr(data, "name", "").rsplit(".", 1)[-1].lower()
        if extension not in ("jpg", "jpeg", "png"):
            raise serializers.ValidationError("Use a JPG, JPEG, or PNG image.")

        image = super().to_internal_value(data)
        if image.image.format not in ("JPEG", "PNG"):
            raise serializers.ValidationError("Use a JPG, JPEG, or PNG image.")
        return image


class StudentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    roll_number = serializers.CharField(source="username", read_only=True)
    year = serializers.SerializerMethodField()
    section = serializers.SerializerMethodField()
    admission_year = serializers.SerializerMethodField()
    profile_picture = StudentProfilePictureField(
        source="student_profile.profile_picture",
        required=False,
        allow_null=True,
    )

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
            "profile_picture",
            "date_joined",
        )
        read_only_fields = tuple(field for field in fields if field != "profile_picture")

    def get_full_name(self, user):
        return user.get_full_name().strip()

    def get_year(self, user):
        return self._get_student_profile_value(user, "year")

    def get_section(self, user):
        return self._get_student_profile_value(user, "section")

    def get_admission_year(self, user):
        return self._get_student_profile_value(user, "admission_year")

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("student_profile", {})
        if "profile_picture" not in profile_data:
            return instance

        profile, _ = StudentProfile.objects.get_or_create(user=instance)
        old_name = profile.profile_picture.name
        old_storage = profile.profile_picture.storage
        picture = profile_data["profile_picture"]

        with transaction.atomic():
            profile.profile_picture = "" if picture is None else picture
            profile.save(update_fields=("profile_picture",))
            if old_name and old_name != profile.profile_picture.name:
                transaction.on_commit(lambda: old_storage.delete(old_name))

        instance.refresh_from_db()
        return instance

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


class StudentPasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def save(self):
        email = self.validated_data["email"].strip()
        students = User.objects.filter(
            email__iexact=email,
            is_active=True,
            is_staff=False,
            is_superuser=False,
        )
        for user in students:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = (
                f"{settings.PASSWORD_RESET_URL}?"
                f"{urlencode({'uid': uid, 'token': token})}"
            )
            send_mail(
                "Reset your ClassVault password",
                (
                    f"Hello {user.get_full_name() or user.get_username()},\n\n"
                    "Use the secure link below to choose a new ClassVault password. "
                    "This link expires and can only be used once.\n\n"
                    f"{reset_url}\n\n"
                    "If you did not request a password reset, you can ignore this email."
                ),
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=False,
            )


class StudentPasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "The passwords do not match."}
            )

        try:
            user_id = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User._default_manager.get(pk=user_id)
        except (TypeError, ValueError, OverflowError, UnicodeDecodeError, User.DoesNotExist):
            raise serializers.ValidationError(
                {"token": "This password reset link is invalid or expired."}
            )

        if (
            not user.is_active
            or user.is_staff
            or user.is_superuser
            or not default_token_generator.check_token(user, attrs["token"])
        ):
            raise serializers.ValidationError(
                {"token": "This password reset link is invalid or expired."}
            )

        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(
                {"new_password": list(error.messages)}
            ) from error

        attrs["user"] = user
        return attrs

    def save(self):
        user = self.validated_data["user"]
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=("password",))
        return user


class ClassVaultTokenObtainPairSerializer(TokenObtainPairSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields[self.username_field].required = False
        self.fields["roll_number"] = serializers.CharField(required=False, write_only=True)
        self.fields["email"] = serializers.CharField(required=False, write_only=True)

    def validate(self, attrs):
        identifiers = [
            attrs.pop(field, None)
            for field in ("roll_number", "email", self.username_field)
        ]
        identifiers = [
            identifier.strip()
            for identifier in identifiers
            if identifier and identifier.strip()
        ]
        if not identifiers:
            raise AuthenticationFailed("Enter your roll number or email and password.")
        if len(identifiers) > 1:
            raise AuthenticationFailed("Provide only one login identifier.")

        identifier = identifiers[0]
        user = User.objects.filter(**{f"{self.username_field}__iexact": identifier}).first()
        if user is None:
            email_field = User.get_email_field_name()
            user = User.objects.filter(**{f"{email_field}__iexact": identifier}).first()

        attrs[self.username_field] = user.get_username() if user else identifier

        try:
            return super().validate(attrs)
        except AuthenticationFailed as error:
            raise AuthenticationFailed("Invalid roll number/email or password.") from error
