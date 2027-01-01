from django.contrib import admin
from django.contrib.auth import get_user_model
from django.forms import BooleanField, ModelMultipleChoiceField
from django.test import TestCase
from django.urls import reverse

from .models import RegistrationCapacity, StudentProfile


User = get_user_model()


class StudentUserAdminTests(TestCase):
    def setUp(self):
        RegistrationCapacity.objects.get_or_create(pk=1, defaults={"capacity": 300})
        self.admin_user = User.objects.create_superuser(
            username="classvault-admin",
            email="admin@example.edu",
            password="Secure!Admin-Account-285",
        )
        self.client.force_login(self.admin_user)
        self.changelist_url = reverse("admin:auth_user_changelist")

    def create_student(self, username="student-roll", **kwargs):
        user = User.objects.create_user(
            username=username,
            email=kwargs.pop("email", "student@example.edu"),
            first_name=kwargs.pop("first_name", "Student"),
            last_name=kwargs.pop("last_name", "Name"),
            **kwargs,
        )
        profile = StudentProfile.objects.create(
            user=user,
            year="2nd",
            section="1",
            admission_year=2025,
        )
        return user, profile

    def test_user_management_list_has_student_fields_search_and_status_filters(self):
        user, _ = self.create_student(
            username="roll-2025",
            email="learner@example.edu",
            first_name="Taylor",
            last_name="Learner",
        )
        user_admin = admin.site._registry[User]

        self.assertIn("roll_number", user_admin.list_display)
        self.assertIn("student_name", user_admin.list_display)
        self.assertIn("academic_year", user_admin.list_display)
        self.assertIn("section", user_admin.list_display)
        self.assertIn("admission_year", user_admin.list_display)
        self.assertTrue({"is_active", "is_staff", "is_superuser"}.issubset(user_admin.list_filter))
        self.assertEqual(
            set(user_admin.search_fields),
            {"username", "email", "first_name", "last_name"},
        )

        for term in ("roll-2025", "learner@example.edu", "Taylor", "Learner"):
            with self.subTest(search=term):
                response = self.client.get(self.changelist_url, {"q": term})
                self.assertEqual(response.status_code, 200)
                self.assertIn(user, response.context["cl"].queryset)
                self.assertContains(
                    response,
                    reverse("admin:auth_user_change", args=(user.pk,)),
                )
                self.assertContains(
                    response,
                    reverse("admin:auth_user_delete", args=(user.pk,)),
                )

    def test_admin_can_create_and_edit_user_and_academic_profile_fields(self):
        add_url = reverse("admin:auth_user_add")
        add_page = self.client.get(add_url)
        add_data = self._change_form_data(add_page)
        add_data.update(
            {
                "username": "new-roll",
                "password1": "Secure!AdminCreated-Student-142",
                "password2": "Secure!AdminCreated-Student-142",
                "usable_password": "true",
                "_save": "Save",
            }
        )
        add_response = self.client.post(
            add_url,
            add_data,
        )
        self.assertEqual(
            add_response.status_code,
            302,
        )
        user = User.objects.get(username="new-roll")
        self.assertTrue(user.check_password("Secure!AdminCreated-Student-142"))

        change_url = reverse("admin:auth_user_change", args=(user.pk,))
        change_response = self.client.get(change_url)
        self.assertEqual(change_response.status_code, 200)
        data = self._change_form_data(change_response)
        inline_formset = change_response.context["inline_admin_formsets"][0].formset
        prefix = inline_formset.prefix
        data.update(
            {
                "username": "updated-roll",
                "first_name": "Updated",
                "last_name": "Student",
                "email": "updated@example.edu",
                f"{prefix}-0-year": "3rd",
                f"{prefix}-0-section": "2",
                f"{prefix}-0-admission_year": "2024",
                "_save": "Save",
            }
        )

        update_response = self.client.post(change_url, data)

        self.assertEqual(update_response.status_code, 302)
        user.refresh_from_db()
        self.assertEqual(user.username, "updated-roll")
        self.assertEqual(user.get_full_name(), "Updated Student")
        self.assertEqual(user.email, "updated@example.edu")
        self.assertEqual(user.student_profile.year, "3rd")
        self.assertEqual(user.student_profile.section, "2")
        self.assertEqual(user.student_profile.admission_year, 2024)

    def test_admin_cannot_change_roll_number_or_email_to_an_existing_value(self):
        existing, _ = self.create_student(
            username="existing-roll",
            email="existing@example.edu",
        )
        target, _ = self.create_student(
            username="target-roll",
            email="target@example.edu",
        )
        change_url = reverse("admin:auth_user_change", args=(target.pk,))
        response = self.client.get(change_url)
        data = self._change_form_data(response)
        data.update(
            {
                "username": existing.username,
                "email": existing.email,
                "_save": "Save",
            }
        )

        update_response = self.client.post(change_url, data)

        self.assertEqual(update_response.status_code, 200)
        self.assertIn("username", update_response.context["adminform"].form.errors)
        self.assertIn("email", update_response.context["adminform"].form.errors)
        target.refresh_from_db()
        self.assertEqual(target.username, "target-roll")
        self.assertEqual(target.email, "target@example.edu")

    def test_admin_deletes_user_and_related_student_data_after_confirmation(self):
        user, profile = self.create_student()
        delete_url = reverse("admin:auth_user_delete", args=(user.pk,))

        confirmation = self.client.get(delete_url)
        self.assertEqual(confirmation.status_code, 200)
        self.assertContains(confirmation, "Are you sure")
        self.assertContains(confirmation, str(profile))
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

        deletion = self.client.post(delete_url, {"post": "yes"})

        self.assertEqual(deletion.status_code, 302)
        self.assertFalse(User.objects.filter(pk=user.pk).exists())
        self.assertFalse(StudentProfile.objects.filter(pk=profile.pk).exists())

    def test_bulk_delete_requires_confirmation_and_protects_self_and_superusers(self):
        student, profile = self.create_student()
        confirmation = self._run_action("delete_selected", [student.pk])

        self.assertEqual(confirmation.status_code, 200)
        self.assertContains(confirmation, "Are you sure")
        self.assertContains(confirmation, str(profile))
        self.assertTrue(User.objects.filter(pk=student.pk).exists())

        deletion = self._run_action(
            "delete_selected",
            [student.pk],
            post="yes",
        )
        self.assertEqual(deletion.status_code, 302)
        self.assertFalse(User.objects.filter(pk=student.pk).exists())
        self.assertFalse(StudentProfile.objects.filter(pk=profile.pk).exists())

        protected_superuser = User.objects.create_superuser(
            username="protected-admin",
            email="protected@example.edu",
            password="Secure!Protected-Admin-875",
        )
        ordinary_student, _ = self.create_student(username="kept-student")
        protected_confirmation = self._run_action(
            "delete_selected",
            [ordinary_student.pk, protected_superuser.pk, self.admin_user.pk],
        )
        self.assertEqual(protected_confirmation.status_code, 200)
        self.assertContains(protected_confirmation, "Cannot delete")

        denied_deletion = self._run_action(
            "delete_selected",
            [ordinary_student.pk, protected_superuser.pk, self.admin_user.pk],
            post="yes",
        )
        self.assertEqual(denied_deletion.status_code, 403)
        self.assertTrue(User.objects.filter(pk=ordinary_student.pk).exists())
        self.assertTrue(User.objects.filter(pk=protected_superuser.pk).exists())
        self.assertTrue(User.objects.filter(pk=self.admin_user.pk).exists())

    def test_admin_cannot_open_delete_confirmation_for_self_or_superuser(self):
        protected_superuser = User.objects.create_superuser(
            username="protected-admin",
            email="protected@example.edu",
            password="Secure!Protected-Admin-875",
        )

        self_response = self.client.get(
            reverse("admin:auth_user_delete", args=(self.admin_user.pk,))
        )
        superuser_response = self.client.get(
            reverse("admin:auth_user_delete", args=(protected_superuser.pk,))
        )

        self.assertEqual(self_response.status_code, 403)
        self.assertEqual(superuser_response.status_code, 403)
        self.assertTrue(User.objects.filter(pk=self.admin_user.pk).exists())
        self.assertTrue(User.objects.filter(pk=protected_superuser.pk).exists())

        list_response = self.client.get(self.changelist_url)
        self.assertContains(
            list_response,
            reverse("admin:auth_user_change", args=(self.admin_user.pk,)),
        )
        self.assertNotContains(
            list_response,
            reverse("admin:auth_user_delete", args=(self.admin_user.pk,)),
        )

    def test_activate_and_deactivate_actions_preserve_admin_and_superuser_accounts(self):
        student, _ = self.create_student()
        student.is_active = False
        student.save(update_fields=("is_active",))

        activated = self._run_action("activate_users", [student.pk])
        self.assertEqual(activated.status_code, 302)
        student.refresh_from_db()
        self.assertTrue(student.is_active)

        deactivated = self._run_action(
            "deactivate_users",
            [student.pk, self.admin_user.pk],
        )
        self.assertEqual(deactivated.status_code, 302)
        student.refresh_from_db()
        self.admin_user.refresh_from_db()
        self.assertFalse(student.is_active)
        self.assertTrue(self.admin_user.is_active)

    def test_non_admin_cannot_access_user_management(self):
        student, _ = self.create_student()
        self.client.force_login(student)

        response = self.client.get(self.changelist_url)

        self.assertEqual(response.status_code, 302)
        self.assertIn("/admin/login/", response.url)

        staff_user = User.objects.create_user(
            username="unprivileged-staff",
            email="staff@example.edu",
            password="Secure!Staff-Account-285",
            is_staff=True,
        )
        self.client.force_login(staff_user)
        response = self.client.get(self.changelist_url)
        self.assertEqual(response.status_code, 403)

    def _run_action(self, action, user_ids, **extra):
        return self.client.post(
            self.changelist_url,
            {
                "action": action,
                "index": "0",
                "_selected_action": [str(user_id) for user_id in user_ids],
                **extra,
            },
        )

    @staticmethod
    def _change_form_data(response):
        form = response.context["adminform"].form
        data = {}
        for name, field in form.fields.items():
            value = form[name].value()
            if isinstance(field, BooleanField):
                if value:
                    data[name] = "on"
            elif isinstance(field, ModelMultipleChoiceField):
                continue
            elif value not in (None, ""):
                data[name] = value

        inline_formsets = response.context["inline_admin_formsets"]
        for inline_admin_formset in inline_formsets:
            formset = inline_admin_formset.formset
            for field in formset.management_form:
                data[field.html_name] = field.value()
            for inline_form in formset.forms:
                for field in inline_form:
                    value = field.value()
                    if value not in (None, ""):
                        data[field.html_name] = value
        return data
