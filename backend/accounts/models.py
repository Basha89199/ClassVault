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
