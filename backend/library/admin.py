from django.contrib import admin

from .models import Subject, Video, VideoReport, WatchHistory


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ("name", "subject_code", "is_active", "created_at", "updated_at")
    list_filter = ("is_active",)
    search_fields = ("name", "subject_code", "description")
    ordering = ("name",)


@admin.register(Video)
class VideoAdmin(admin.ModelAdmin):
    list_display = ("title", "subject", "submitted_by", "presentation_date", "is_hidden", "created_at")
    list_filter = ("is_hidden", "subject", "presentation_date")
    search_fields = ("title", "submitted_by__username", "submitted_by__email")
    readonly_fields = ("drive_file_id", "created_at", "updated_at")
    autocomplete_fields = ("subject", "submitted_by")
    actions = ("hide_videos", "show_videos")

    @admin.action(description="Hide selected videos from students")
    def hide_videos(self, request, queryset):
        queryset.update(is_hidden=True)

    @admin.action(description="Show selected videos to students")
    def show_videos(self, request, queryset):
        queryset.update(is_hidden=False)


@admin.register(WatchHistory)
class WatchHistoryAdmin(admin.ModelAdmin):
    list_display = ("student", "video", "watched_at")
    list_filter = ("watched_at",)
    search_fields = ("student__username", "video__title")
    readonly_fields = ("student", "video", "watched_at")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(VideoReport)
class VideoReportAdmin(admin.ModelAdmin):
    list_display = ("video", "student", "reason", "is_resolved", "created_at")
    list_filter = ("reason", "is_resolved", "created_at")
    search_fields = ("video__title", "student__username", "details")
    readonly_fields = ("student", "video", "reason", "details", "created_at")
    list_editable = ("is_resolved",)
    fieldsets = (
        (None, {"fields": ("student", "video", "reason", "details", "created_at")}),
        ("Resolution", {"fields": ("is_resolved", "admin_notes")}),
    )
