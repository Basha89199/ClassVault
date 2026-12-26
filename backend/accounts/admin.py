from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserChangeForm, UserCreationForm
from django.core.exceptions import ValidationError
from django import forms

from .capacity import ensure_student_capacity
from .models import RegistrationCapacity


User = get_user_model()


class CapacityAwareUserCreationForm(UserCreationForm):
    def clean(self):
        cleaned_data = super().clean()
        if cleaned_data.get("username"):
            try:
                ensure_student_capacity()
            except ValidationError as error:
                raise forms.ValidationError(error.messages) from error
        return cleaned_data


class CapacityAwareUserChangeForm(UserChangeForm):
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


class StudentAdmin(UserAdmin):
    form = CapacityAwareUserChangeForm
    add_form = CapacityAwareUserCreationForm
    list_display = (
        "username",
        "email",
        "first_name",
        "last_name",
        "is_active",
        "is_staff",
        "is_superuser",
    )
    list_filter = ("is_active", "is_staff", "is_superuser", "groups")
    search_fields = ("username", "email", "first_name", "last_name")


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
