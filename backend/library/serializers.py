from django.contrib.auth import get_user_model
from rest_framework import serializers

from .drive import extract_drive_file_id
from .models import Subject, Video, VideoReport, WatchHistory


User = get_user_model()


class SubjectSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ("id", "name", "subject_code", "description")


class SubjectSerializer(serializers.ModelSerializer):
    video_count = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ("id", "name", "subject_code", "description", "video_count")

    def get_video_count(self, subject):
        if hasattr(subject, "visible_video_count"):
            return subject.visible_video_count
        return subject.videos.filter(is_hidden=False).count()


class SubjectRelatedField(serializers.PrimaryKeyRelatedField):
    def use_pk_only_optimization(self):
        return False

    def to_representation(self, value):
        return SubjectSummarySerializer(value).data


class PresenterSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "first_name", "last_name", "full_name")

    def get_full_name(self, user):
        return user.get_full_name().strip()


class VideoSerializer(serializers.ModelSerializer):
    subject = SubjectRelatedField(queryset=Subject.objects.filter(is_active=True))
    presenter = PresenterSerializer(source="submitted_by", read_only=True)
    drive_file_id = serializers.CharField(read_only=True)

    class Meta:
        model = Video
        fields = (
            "id",
            "title",
            "description",
            "subject",
            "presenter",
            "presentation_date",
            "drive_url",
            "drive_file_id",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "presenter", "drive_file_id", "created_at", "updated_at")

    def validate_title(self, value):
        title = value.strip()
        if not title:
            raise serializers.ValidationError("A presentation title is required.")
        return title

    def validate_drive_url(self, value):
        value = value.strip()
        extract_drive_file_id(value)
        return value


class WatchHistoryCreateSerializer(serializers.Serializer):
    video = serializers.PrimaryKeyRelatedField(
        queryset=Video.objects.filter(is_hidden=False, subject__is_active=True)
    )


class WatchHistorySerializer(serializers.ModelSerializer):
    video = VideoSerializer(read_only=True)

    class Meta:
        model = WatchHistory
        fields = ("id", "video", "watched_at")
        read_only_fields = fields


class VideoReportCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoReport
        fields = ("reason", "details")


class VideoReportAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoReport
        fields = ("id", "video", "reason", "details", "created_at")
        read_only_fields = fields
