from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import SubjectViewSet, VideoViewSet


router = DefaultRouter()
router.register("subjects", SubjectViewSet, basename="subject")
router.register("videos", VideoViewSet, basename="video")

urlpatterns = [
    path("", include(router.urls)),
]
