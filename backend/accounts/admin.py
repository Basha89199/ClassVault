from django import forms
from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import AdminUserCreationForm, UserChangeForm
from django.core.exceptions import PermissionDenied, ValidationError
from django.db.models import Q
from django.urls import reverse
from django.utils.html import format_html

from .capacity import ensure_student_capacity
from .models import RegistrationCapacity, StudentProfile


User = get_user_model()


class CapacityAwareUserCreationForm(AdminUserCreationForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["username"].label = "Roll number"

    def clean(self):
        cleaned_data = super().clean()
        if cleaned_data.get("username"):
            try:
                ensure_student_capacity()
            except ValidationError as error:
                raise forms.ValidationError(error.messages) from error
        return cleaned_data


class CapacityAwareUserChangeForm(UserChangeForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["username"].label = "Roll number"

    def clean_username(self):
        roll_number = self.cleaned_data["username"].strip()
        duplicates = User.objects.filter(username__iexact=roll_number).exclude(
            pk=self.instance.pk
        )
        if duplicates.exists():
            raise forms.ValidationError(
                "An account with this roll number already exists."
            )
        return roll_number

    def clean_email(self):
        email = (self.cleaned_data.get("email") or "").strip().lower()
        duplicates = User.objects.filter(email__iexact=email).exclude(
            pk=self.instance.pk
        )
        if email and duplicates.exists():
            raise forms.ValidationError("An account with this email already exists.")
        return email

    def clean(self):
        cleaned_data = super().clean()
        if self.instance.pk:
            was_staff = self.instance.is_staff or self.instance.is_superuser
            will_be_student = (
                not cleaned_data.get("is_staff")
                and not cleaned_data.get("is_superuser")
            )
            if was_staff and will_be_student:
                try:
                    ensure_student_capacity()
                except ValidationError as error:
                    raise forms.ValidationError(error.messages) from error
        return cleaned_data


class StudentProfileInline(admin.StackedInline):
    model = StudentProfile
    extra = 1
    max_num = 1
    can_delete = False
    fields = ("year", "section", "admission_year")


class StudentAdmin(UserAdmin):
    form = CapacityAwareUserChangeForm
    add_form = CapacityAwareUserCreationForm
    inlines = (StudentProfileInline,)
    readonly_fields = ("last_login", "date_joined")
    list_display = (
        "roll_number",
        "student_name",
        "email",
        "academic_year",
        "section",
        "admission_year",
        "is_active",
        "is_staff",
        "is_superuser",
    )
    list_filter = ("is_active", "is_staff", "is_superuser", "groups")
    search_fields = ("username", "email", "first_name", "last_name")
    list_display_links = ("roll_number",)
    list_per_page = 25
    actions = ("activate_users", "deactivate_users", "delete_selected")

    @admin.display(description="Roll number", ordering="username")
    def roll_number(self, user):
        return user.username

    @admin.display(description="Student name", ordering="first_name")
    def student_name(self, user):
        return user.get_full_name() or "—"

    @admin.display(description="Academic year", ordering="student_profile__year")
    def academic_year(self, user):
        return self._student_profile_value(user, "year")

    @admin.display(description="Section", ordering="student_profile__section")
    def section(self, user):
        return self._student_profile_value(user, "section")

    @admin.display(
        description="Admission year",
        ordering="student_profile__admission_year",
    )
    def admission_year(self, user):
        return self._student_profile_value(user, "admission_year")

    @staticmethod
    def _student_profile_value(user, field):
        try:
            return getattr(user.student_profile, field) or "—"
        except StudentProfile.DoesNotExist:
            return "—"

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("student_profile")

    def get_list_display(self, request):
        return (*super().get_list_display(request), self._user_actions(request))

    def _user_actions(self, request):
        @admin.display(description="Actions")
        def user_actions(user):
            edit_url = reverse(
                f"{self.admin_site.name}:{self.opts.app_label}_{self.opts.model_name}_change",
                args=(user.pk,),
            )
            if self.has_change_permission(request, user):
                edit_link = format_html('<a href="{}">Edit</a>', edit_url)
            else:
                edit_link = format_html('<a href="{}">View</a>', edit_url)
            if not self.has_delete_permission(request, user):
                return edit_link

            delete_url = reverse(
                f"{self.admin_site.name}:{self.opts.app_label}_{self.opts.model_name}_delete",
                args=(user.pk,),
            )
            delete_link = format_html('<a href="{}">Delete</a>', delete_url)
            return format_html("{} | {}", edit_link, delete_link)

        return user_actions

    @admin.action(description="Activate selected users", permissions=("change",))
    def activate_users(self, request, queryset):
        updated = queryset.filter(is_active=False).update(is_active=True)
        self.message_user(
            request,
            f"Activated {updated} user account(s).",
            messages.SUCCESS,
        )

    @admin.action(description="Deactivate selected users", permissions=("change",))
    def deactivate_users(self, request, queryset):
        protected = queryset.filter(Q(pk=request.user.pk) | Q(is_superuser=True))
        protected_count = protected.count()
        updated = (
            queryset.exclude(Q(pk=request.user.pk) | Q(is_superuser=True))
            .filter(is_active=True)
            .update(is_active=False)
        )
        self.message_user(
            request,
            f"Deactivated {updated} user account(s).",
            messages.SUCCESS,
        )
        if protected_count:
            self.message_user(
                request,
                "Your own account and superuser accounts were not deactivated.",
                messages.WARNING,
            )

    def has_delete_permission(self, request, obj=None):
        if obj is not None and (
            obj.is_superuser or obj.pk == request.user.pk
        ):
            return False
        return super().has_delete_permission(request, obj)

    def delete_model(self, request, obj):
        if obj.is_superuser or obj.pk == request.user.pk:
            raise PermissionDenied("Your own and superuser accounts cannot be deleted.")
        super().delete_model(request, obj)

    def delete_queryset(self, request, queryset):
        if queryset.filter(Q(pk=request.user.pk) | Q(is_superuser=True)).exists():
            raise PermissionDenied("Your own and superuser accounts cannot be deleted.")
        super().delete_queryset(request, queryset)

admin.site.unregister(User)
admin.site.register(User, StudentAdmin)


@admin.register(RegistrationCapacity)
class RegistrationCapacityAdmin(admin.ModelAdmin):
    list_display = ("capacity", "registered_students")
    fields = ("capacity",)

    @admin.display(description="Registered students")
    def registered_students(self, obj):
        return User.objects.filter(is_staff=False, is_superuser=False).count()

    def has_add_permission(self, request):
        return not RegistrationCapacity.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
