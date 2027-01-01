import io
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.test import override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .admin import CapacityAwareUserCreationForm
from .models import RegistrationCapacity, StudentProfile


User = get_user_model()


class StudentAccountApiTests(APITestCase):
    def setUp(self):
        self.register_url = "/api/accounts/register/"
        self.credentials = {
            "roll_number": "student-one",
            "email": "student@example.edu",
            "first_name": "Student",
            "last_name": "One",
            "year": "2nd",
            "section": "1",
            "admission_year": 2025,
            "password": "Secure!Vault-Student-934",
            "password_confirm": "Secure!Vault-Student-934",
        }

    @staticmethod
    def make_image_upload(image_format="PNG", pad_to=None):
        image = Image.new("RGB", (8, 8), (70, 120, 190))
        image_file = io.BytesIO()
        image.save(image_file, format=image_format)
        content = image_file.getvalue()
        if pad_to:
            content += b"\0" * (pad_to - len(content))

        extension = "png" if image_format == "PNG" else "jpg"
        return SimpleUploadedFile(
            f"profile.{extension}",
            content,
            content_type=f"image/{'png' if image_format == 'PNG' else 'jpeg'}",
        )

    def test_registration_creates_hashed_student_and_returns_safe_profile(self):
        response = self.client.post(self.register_url, self.credentials, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="student-one")
        self.assertTrue(user.check_password(self.credentials["password"]))
        self.assertFalse(user.is_staff)
        self.assertEqual(user.student_profile.year, "2nd")
        self.assertEqual(user.student_profile.section, "1")
        self.assertEqual(user.student_profile.admission_year, 2025)
        self.assertNotIn("password", response.data)
        self.assertNotIn("password_confirm", response.data)
        self.assertEqual(response.data["full_name"], "Student One")
        self.assertEqual(response.data["roll_number"], "student-one")

    def test_registration_rejects_mismatched_passwords(self):
        payload = {**self.credentials, "password_confirm": "Another!Password-48"}

        response = self.client.post(self.register_url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(username="student-one").exists())

    def test_registration_rejects_passwords_that_fail_django_validation(self):
        payload = {
            **self.credentials,
            "password": "password",
            "password_confirm": "password",
        }

        response = self.client.post(self.register_url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", response.data)
        self.assertFalse(User.objects.filter(username="student-one").exists())

    def test_registration_rejects_duplicate_roll_number(self):
        User.objects.create_user(
            username="student-one",
            email="prior@example.edu",
            password="Secure!Prior-Student-903",
        )

        response = self.client.post(self.register_url, self.credentials, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("roll_number", response.data)

    def test_admin_accounts_do_not_consume_student_capacity(self):
        RegistrationCapacity.objects.filter(pk=1).update(capacity=1)
        User.objects.create_superuser(
            username="college-admin",
            email="admin@example.edu",
            password="Secure!Admin-Password-748",
        )

        response = self.client.post(self.register_url, self.credentials, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            User.objects.filter(is_staff=False, is_superuser=False).count(),
            1,
        )

    def test_registration_stops_at_configured_capacity(self):
        RegistrationCapacity.objects.filter(pk=1).update(capacity=1)
        User.objects.create_user(
            username="existing-student",
            email="existing@example.edu",
            password="Secure!Existing-Student-148",
        )

        response = self.client.post(self.register_url, self.credentials, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"][0], "Student registration is currently full.")

    def test_admin_student_creation_also_obeys_capacity(self):
        RegistrationCapacity.objects.filter(pk=1).update(capacity=0)
        form = CapacityAwareUserCreationForm(
            data={
                "username": "admin-created-student",
                "password1": "Secure!AdminCreated-Student-753",
                "password2": "Secure!AdminCreated-Student-753",
            }
        )

        with transaction.atomic():
            self.assertFalse(form.is_valid())

        self.assertIn("Student registration is currently full.", str(form.errors))

    def test_token_and_profile_endpoints_work_for_student(self):
        registration_response = self.client.post(
            self.register_url,
            self.credentials,
            format="json",
        )
        self.assertEqual(registration_response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="student-one")
        self.assertTrue(user.is_active)

        token_response = self.client.post(
            "/api/token/",
            {
                "roll_number": f" {user.username.upper()} ",
                "password": self.credentials["password"],
            },
            format="json",
        )
        self.assertEqual(token_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", token_response.data)
        self.assertIn("refresh", token_response.data)

        email_token_response = self.client.post(
            "/api/token/",
            {
                "email": user.email.upper(),
                "password": self.credentials["password"],
            },
            format="json",
        )
        self.assertEqual(email_token_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", email_token_response.data)
        self.assertIn("refresh", email_token_response.data)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {token_response.data['access']}"
        )
        profile_response = self.client.get("/api/accounts/me/")

        self.assertEqual(profile_response.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_response.data["id"], user.pk)
        self.assertEqual(profile_response.data["roll_number"], user.username)

    def test_login_rejects_inactive_accounts_with_clear_generic_error(self):
        user = User.objects.create_user(
            username="inactive-student",
            email="inactive@example.edu",
            password="Secure!Inactive-Student-284",
        )
        user.is_active = False
        user.save(update_fields=("is_active",))

        response = self.client.post(
            "/api/token/",
            {
                "roll_number": user.username,
                "password": "Secure!Inactive-Student-284",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(response.data["detail"], "Invalid roll number/email or password.")

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        PASSWORD_RESET_URL="http://localhost:5173/reset-password",
    )
    def test_password_reset_link_changes_password_once_and_hides_account_existence(self):
        user = User.objects.create_user(
            username="reset-student",
            email="reset@example.edu",
            password="Secure!Old-Password-598",
        )
        reset_url = "/api/accounts/password-reset/"
        expected_message = (
            "If an active student account uses that email, "
            "a password reset link has been sent."
        )

        unknown_response = self.client.post(
            reset_url,
            {"email": "unknown@example.edu"},
            format="json",
        )
        self.assertEqual(unknown_response.status_code, status.HTTP_200_OK)
        self.assertEqual(unknown_response.data["detail"], expected_message)
        self.assertEqual(len(mail.outbox), 0)

        request_response = self.client.post(
            reset_url,
            {"email": user.email.upper()},
            format="json",
        )
        self.assertEqual(request_response.status_code, status.HTTP_200_OK)
        self.assertEqual(request_response.data["detail"], expected_message)
        self.assertEqual(len(mail.outbox), 1)

        reset_link = next(
            part
            for part in mail.outbox[0].body.split()
            if part.startswith("http://localhost:5173/reset-password?")
        )
        query = parse_qs(urlsplit(reset_link).query)
        payload = {
            "uid": query["uid"][0],
            "token": query["token"][0],
            "new_password": "Violet!Paper-Taxi-824",
            "confirm_password": "Violet!Paper-Taxi-824",
        }
        weak_response = self.client.post(
            "/api/accounts/password-reset/confirm/",
            {**payload, "new_password": "password", "confirm_password": "password"},
            format="json",
        )
        self.assertEqual(weak_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("new_password", weak_response.data)
        self.assertTrue(user.check_password("Secure!Old-Password-598"))

        confirm_response = self.client.post(
            "/api/accounts/password-reset/confirm/",
            payload,
            format="json",
        )
        self.assertEqual(confirm_response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.check_password(payload["new_password"]))
        self.assertFalse(user.check_password("Secure!Old-Password-598"))

        replay_response = self.client.post(
            "/api/accounts/password-reset/confirm/",
            payload,
            format="json",
        )
        self.assertEqual(replay_response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_profile_picture_accepts_exactly_4_kb_and_preserves_old_picture_on_failure(self):
        user = User.objects.create_user(
            username="picture-student",
            email="picture@example.edu",
            password="Secure!Picture-Student-685",
        )
        profile = StudentProfile.objects.create(user=user)
        self.client.force_authenticate(user=user)

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                boundary_upload = self.make_image_upload(pad_to=4096)
                response = self.client.patch(
                    "/api/accounts/me/",
                    {"profile_picture": boundary_upload},
                    format="multipart",
                )
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                profile.refresh_from_db()
                self.assertEqual(profile.profile_picture.size, 4096)

                original_name = profile.profile_picture.name
                with profile.profile_picture.open("rb") as saved_picture:
                    original_content = saved_picture.read()

                oversized_upload = self.make_image_upload(pad_to=4097)
                self.assertEqual(oversized_upload.size, 4097)
                failed_response = self.client.patch(
                    "/api/accounts/me/",
                    {"profile_picture": oversized_upload},
                    format="multipart",
                )
                self.assertEqual(failed_response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("profile_picture", failed_response.data)

                profile.refresh_from_db()
                self.assertEqual(profile.profile_picture.name, original_name)
                with profile.profile_picture.open("rb") as saved_picture:
                    self.assertEqual(saved_picture.read(), original_content)

                with self.captureOnCommitCallbacks(execute=True):
                    removed_response = self.client.patch(
                        "/api/accounts/me/",
                        {"profile_picture": None},
                        format="json",
                    )
                self.assertEqual(removed_response.status_code, status.HTTP_200_OK)
                profile.refresh_from_db()
                self.assertFalse(profile.profile_picture)
                self.assertFalse(profile.profile_picture.storage.exists(original_name))

    def test_profile_picture_accepts_jpeg(self):
        user = User.objects.create_user(
            username="jpeg-student",
            email="jpeg@example.edu",
            password="Secure!JPEG-Student-685",
        )
        StudentProfile.objects.create(user=user)
        other_user = User.objects.create_user(
            username="other-picture-student",
            email="other-picture@example.edu",
            password="Secure!OtherPicture-Student-685",
        )
        other_profile = StudentProfile.objects.create(user=other_user)
        self.client.force_authenticate(user=user)

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                response = self.client.patch(
                    "/api/accounts/me/",
                    {
                        "profile_picture": self.make_image_upload("JPEG"),
                        "user": other_user.pk,
                    },
                    format="multipart",
                )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["profile_picture"].endswith(".jpg"))
        other_profile.refresh_from_db()
        self.assertFalse(other_profile.profile_picture)

    def test_vite_origins_are_allowed_by_cors(self):
        for origin in ("http://localhost:5173", "http://localhost:5174"):
            with self.subTest(origin=origin):
                response = self.client.options(
                    "/api/subjects/",
                    HTTP_ORIGIN=origin,
                    HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET",
                )
                self.assertEqual(
                    response.headers.get("Access-Control-Allow-Origin"),
                    origin,
                )
