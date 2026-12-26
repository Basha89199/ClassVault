from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import status
from rest_framework.test import APITestCase

from .admin import CapacityAwareUserCreationForm
from .models import RegistrationCapacity


User = get_user_model()


class StudentAccountApiTests(APITestCase):
    def setUp(self):
        self.register_url = "/api/accounts/register/"
        self.credentials = {
            "username": "student-one",
            "email": "student@example.edu",
            "first_name": "Student",
            "last_name": "One",
            "password": "Secure!Vault-Student-934",
            "password_confirm": "Secure!Vault-Student-934",
        }

    def test_registration_creates_hashed_student_and_returns_safe_profile(self):
        response = self.client.post(self.register_url, self.credentials, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="student-one")
        self.assertTrue(user.check_password(self.credentials["password"]))
        self.assertFalse(user.is_staff)
        self.assertNotIn("password", response.data)
        self.assertNotIn("password_confirm", response.data)
        self.assertEqual(response.data["full_name"], "Student One")

    def test_registration_rejects_mismatched_passwords(self):
        payload = {**self.credentials, "password_confirm": "Another!Password-48"}

        response = self.client.post(self.register_url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(username="student-one").exists())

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
        user = User.objects.create_user(
            username="student-login",
            email="login@example.edu",
            password="Secure!Login-Student-284",
        )

        token_response = self.client.post(
            "/api/token/",
            {"username": user.username, "password": "Secure!Login-Student-284"},
            format="json",
        )
        self.assertEqual(token_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", token_response.data)
        self.assertIn("refresh", token_response.data)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {token_response.data['access']}"
        )
        profile_response = self.client.get("/api/accounts/me/")

        self.assertEqual(profile_response.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_response.data["id"], user.pk)

    def test_email_can_be_used_for_login(self):
        user = User.objects.create_user(
            username="email-login",
            email="email-login@example.edu",
            password="Secure!Email-Student-584",
        )

        response = self.client.post(
            "/api/token/",
            {"username": user.email, "password": "Secure!Email-Student-584"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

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
