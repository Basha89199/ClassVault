from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError

from .models import RegistrationCapacity


MAX_STUDENT_ACCOUNTS = 300
User = get_user_model()


def ensure_student_capacity(exclude_user_id=None):
    capacity = RegistrationCapacity.objects.select_for_update().get(pk=1)
    students = User.objects.filter(is_staff=False, is_superuser=False)
    if exclude_user_id is not None:
        students = students.exclude(pk=exclude_user_id)

    allowed_capacity = min(capacity.capacity, MAX_STUDENT_ACCOUNTS)
    if students.count() >= allowed_capacity:
        raise ValidationError("Student registration is currently full.")
