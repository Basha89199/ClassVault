from django.db.models import Count, Q
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission, SAFE_METHODS, IsAdminUser
from rest_framework.response import Response

from accounts.permissions import IsRegisteredStudent

from .models import Subject, Video, VideoReport
from .serializers import (
    SubjectSerializer,
    VideoReportAdminSerializer,
    VideoReportCreateSerializer,
    VideoSerializer,
)


class IsVideoOwnerOrAdmin(BasePermission):
    def has_object_permission(self, request, view, video):
        return bool(
            request.method in SAFE_METHODS
            or request.user.is_staff
            or request.user.is_superuser
            or video.submitted_by_id == request.user.pk
        )


class IsStudentOrAdminForVideoChanges(BasePermission):
    def has_permission(self, request, view):
        if IsRegisteredStudent().has_permission(request, view):
            return True
        return request.method not in SAFE_METHODS and IsAdminUser().has_permission(
            request, view
        )


class SubjectViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = SubjectSerializer
    permission_classes = (IsRegisteredStudent,)
    lookup_value_regex = r"\d+"

    def get_queryset(self):
        queryset = (
            Subject.objects.filter(is_active=True)
            .annotate(
                visible_video_count=Count(
                    "videos",
                    filter=Q(videos__is_hidden=False),
                )
            )
            .order_by("name", "pk")
        )
        search = self.request.query_params.get("search", "").strip()
        if search:
            if len(search) > 200:
                raise ValidationError({"search": "Search text must be at most 200 characters."})
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(subject_code__icontains=search)
                | Q(description__icontains=search)
            )
        return queryset


class VideoViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = VideoSerializer
    permission_classes = (IsStudentOrAdminForVideoChanges, IsVideoOwnerOrAdmin)
    lookup_value_regex = r"\d+"
    ordering_fields = {
        "created_at": "created_at",
        "presentation_date": "presentation_date",
        "title": "title",
    }

    def get_queryset(self):
        queryset = (
            Video.objects.filter(is_hidden=False, subject__is_active=True)
            .select_related("subject", "submitted_by")
        )

        subject_id = self.request.query_params.get("subject")
        if subject_id:
            try:
                subject_id = int(subject_id)
            except (TypeError, ValueError) as error:
                raise ValidationError({"subject": "Subject must be a valid subject ID."}) from error
            queryset = queryset.filter(subject_id=subject_id)

        search = self.request.query_params.get("search", "").strip()
        if search:
            if len(search) > 200:
                raise ValidationError({"search": "Search text must be at most 200 characters."})
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(submitted_by__username__icontains=search)
                | Q(submitted_by__email__icontains=search)
                | Q(submitted_by__first_name__icontains=search)
                | Q(submitted_by__last_name__icontains=search)
            )

        ordering = self.request.query_params.get("ordering", "-created_at")
        descending = ordering.startswith("-")
        field = ordering[1:] if descending else ordering
        if field not in self.ordering_fields:
            raise ValidationError(
                {"ordering": "Use created_at, presentation_date, or title for ordering."}
            )
        order_field = self.ordering_fields[field]
        return queryset.order_by(f"-{order_field}" if descending else order_field, "-pk")

    def perform_create(self, serializer):
        serializer.save(submitted_by=self.request.user)

    @action(detail=True, methods=("post",), url_path="reports")
    def reports(self, request, pk=None):
        video = self.get_object()
        serializer = VideoReportCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        report = serializer.save(student=request.user, video=video)
        response_serializer = VideoReportAdminSerializer(report)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)
