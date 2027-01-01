from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class RegistrationCapacity(models.Model):
    capacity = models.PositiveSmallIntegerField(
        default=300,
        validators=[MinValueValidator(0), MaxValueValidator(300)],
    )

    class Meta:
        verbose_name = "student registration capacity"
        verbose_name_plural = "student registration capacity"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.capacity} student accounts"


class StudentProfile(models.Model):
    class Year(models.TextChoices):
        SECOND = "2nd", "2nd"
        THIRD = "3rd", "3rd"
        FOURTH = "4th", "4th"

    class Section(models.TextChoices):
        ONE = "1", "1"
        TWO = "2", "2"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="student_profile",
    )
    year = models.CharField(max_length=3, choices=Year.choices, blank=True)
    section = models.CharField(max_length=1, choices=Section.choices, blank=True)
    admission_year = models.PositiveSmallIntegerField(null=True, blank=True)
    profile_picture = models.ImageField(
        upload_to="profile_pictures/",
        blank=True,
    )

    def __str__(self):
        return f"{self.user.get_username()} profile"
