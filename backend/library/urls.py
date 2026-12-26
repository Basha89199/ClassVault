from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import SubjectViewSet, VideoViewSet, WatchHistoryListCreateView


router = DefaultRouter()
router.register("subjects", SubjectViewSet, basename="subject")
router.register("videos", VideoViewSet, basename="video")

urlpatterns = [
    path("watch-history/", WatchHistoryListCreateView.as_view(), name="watch-history"),
    path("", include(router.urls)),
]
