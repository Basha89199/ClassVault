from rest_framework.permissions import BasePermission


class IsRegisteredStudent(BasePermission):
    message = "An active student account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and not user.is_staff
            and not user.is_superuser
        )
