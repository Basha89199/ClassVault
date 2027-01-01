from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models
from django.utils import timezone

from .drive import extract_drive_file_id


class Subject(models.Model):
    name = models.CharField(max_length=120, unique=True)
    subject_code = models.CharField(
        max_length=20,
        unique=True,
        help_text="Unique short identifier shown to students, such as BIO101.",
        validators=[
            RegexValidator(
                r"^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$",
                "Use letters, numbers, hyphens, or underscores in the subject code.",
            )
        ],
    )
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("name",)

    def clean(self):
        super().clean()
        if self.subject_code:
            self.subject_code = self.subject_code.strip().upper()

    def save(self, *args, **kwargs):
        if self.subject_code:
            self.subject_code = self.subject_code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Video(models.Model):
    subject = models.ForeignKey(
        Subject,
        on_delete=models.PROTECT,
        related_name="videos",
    )
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submitted_videos",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    presentation_date = models.DateField(blank=True, null=True)
    video_url = models.URLField(max_length=2048)
    drive_file_id = models.CharField(max_length=200, editable=False)
    is_hidden = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at",)

    def clean(self):
        super().clean()
        try:
            self.drive_file_id = extract_drive_file_id(self.video_url)
        except ValidationError as error:
            raise ValidationError({"video_url": error.messages}) from error

    def save(self, *args, **kwargs):
        self.drive_file_id = extract_drive_file_id(self.video_url)
        self.video_url = self.video_url.strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class WatchHistory(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="video_watch_history",
    )
    video = models.ForeignKey(
        Video,
        on_delete=models.CASCADE,
        related_name="watch_history",
    )
    watched_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ("-watched_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("student", "video"),
                name="unique_student_video_watch",
            )
        ]

    def __str__(self):
        return f"{self.student} watched {self.video}"


class VideoReport(models.Model):
    class Reason(models.TextChoices):
        INAPPROPRIATE = "inappropriate", "Inappropriate content"
        BROKEN_LINK = "broken_link", "Broken video link"
        COPYRIGHT = "copyright", "Copyright concern"
        OTHER = "other", "Other"

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="video_reports",
    )
    video = models.ForeignKey(
        Video,
        on_delete=models.CASCADE,
        related_name="reports",
    )
    reason = models.CharField(max_length=24, choices=Reason.choices)
    details = models.TextField(blank=True, max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)
    is_resolved = models.BooleanField(default=False)
    admin_notes = models.TextField(blank=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self):
        return f"{self.get_reason_display()} report for {self.video}"
