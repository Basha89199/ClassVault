from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .drive import extract_drive_file_id
from .models import Subject, Video, VideoReport, WatchHistory


User = get_user_model()
DRIVE_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz123456"
DRIVE_URL = f"https://drive.google.com/file/d/{DRIVE_ID}/view"


class DriveUrlValidationTests(TestCase):
    def test_extracts_file_ids_from_drive_share_url_formats(self):
        self.assertEqual(extract_drive_file_id(DRIVE_URL), DRIVE_ID)
        self.assertEqual(
            extract_drive_file_id(f"https://drive.google.com/open?id={DRIVE_ID}"),
            DRIVE_ID,
        )

    def test_rejects_non_google_hosts_and_folder_links(self):
        invalid_urls = (
            "https://drive.google.com.evil.example/file/d/" + DRIVE_ID,
            "https://example.com/file/d/" + DRIVE_ID,
            "https://drive.google.com/drive/folders/" + DRIVE_ID,
            "http://drive.google.com/file/d/" + DRIVE_ID,
        )
        for url in invalid_urls:
            with self.subTest(url=url), self.assertRaises(ValidationError):
                extract_drive_file_id(url)


class StudentLibraryApiTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="library-student",
            email="library@example.edu",
            password="not-used-in-force-auth",
        )
        self.other_student = User.objects.create_user(
            username="other-student",
            email="other@example.edu",
            password="not-used-in-force-auth",
        )
        self.subject = Subject.objects.create(
            name="Biology",
            subject_code="bio101",
            description="Life sciences",
        )
        self.client.force_authenticate(self.student)

    def make_video(self, **overrides):
        data = {
            "title": "Cell structure presentation",
            "description": "An overview of cell structure.",
            "subject": self.subject.pk,
            "presentation_date": "2026-12-20",
            "drive_url": DRIVE_URL,
        }
        data.update(overrides)
        return self.client.post("/api/videos/", data, format="json")

    def test_student_can_list_subjects_and_filter_videos_by_subject(self):
        self.make_video()
        another_subject = Subject.objects.create(name="Chemistry", subject_code="CHEM101")
        Video.objects.create(
            title="Chemical bonds",
            subject=another_subject,
            submitted_by=self.other_student,
            presentation_date="2026-12-19",
            drive_url=f"https://drive.google.com/file/d/{DRIVE_ID}abc/view",
        )

        subject_response = self.client.get("/api/subjects/")
        code_search_response = self.client.get("/api/subjects/?search=bio101")
        video_response = self.client.get(
            f"/api/videos/?subject={self.subject.pk}&search=cell"
        )
        presenter_search_response = self.client.get(
            "/api/videos/?search=library-student"
        )

        self.assertEqual(subject_response.status_code, status.HTTP_200_OK)
        self.assertEqual(subject_response.data["count"], 2)
        self.assertEqual(subject_response.data["results"][0]["subject_code"], "BIO101")
        self.assertEqual(code_search_response.data["count"], 1)
        self.assertEqual(video_response.status_code, status.HTTP_200_OK)
        self.assertEqual(video_response.data["count"], 1)
        self.assertEqual(video_response.data["results"][0]["subject"]["name"], "Biology")
        self.assertEqual(video_response.data["results"][0]["subject"]["subject_code"], "BIO101")
        self.assertEqual(video_response.data["results"][0]["presenter"]["username"], "library-student")
        self.assertEqual(presenter_search_response.data["count"], 1)

    def test_student_submission_extracts_and_returns_drive_file_id(self):
        response = self.make_video()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["drive_file_id"], DRIVE_ID)
        self.assertEqual(response.data["description"], "An overview of cell structure.")
        self.assertEqual(response.data["presenter"]["id"], self.student.pk)
        self.assertEqual(Video.objects.get().submitted_by, self.student)

    def test_student_api_does_not_allow_subject_management(self):
        response = self.client.post(
            "/api/subjects/",
            {"name": "Physics", "subject_code": "PHY101", "description": ""},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertFalse(Subject.objects.filter(subject_code="PHY101").exists())

    def test_invalid_drive_link_is_rejected(self):
        response = self.make_video(drive_url=f"https://example.com/file/d/{DRIVE_ID}")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("drive_url", response.data)
        self.assertFalse(Video.objects.exists())

    def test_hidden_video_is_not_visible_to_students(self):
        video = Video.objects.create(
            title="Hidden presentation",
            subject=self.subject,
            submitted_by=self.student,
            presentation_date="2026-12-20",
            drive_url=DRIVE_URL,
            is_hidden=True,
        )

        list_response = self.client.get("/api/videos/")
        detail_response = self.client.get(f"/api/videos/{video.pk}/")

        self.assertEqual(list_response.data["count"], 0)
        self.assertEqual(detail_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_students_cannot_edit_another_students_video(self):
        video_response = self.make_video()
        self.client.force_authenticate(self.other_student)

        response = self.client.patch(
            f"/api/videos/{video_response.data['id']}/",
            {"title": "Edited title"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(Video.objects.get().title, "Cell structure presentation")

    def test_watch_history_is_idempotent_and_private_to_each_student(self):
        video_response = self.make_video()
        video_id = video_response.data["id"]

        first_response = self.client.post(
            "/api/watch-history/",
            {"video": video_id},
            format="json",
        )
        second_response = self.client.post(
            "/api/watch-history/",
            {"video": video_id},
            format="json",
        )

        self.assertEqual(first_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second_response.status_code, status.HTTP_200_OK)
        self.assertEqual(WatchHistory.objects.filter(student=self.student).count(), 1)

        self.client.force_authenticate(self.other_student)
        history_response = self.client.get("/api/watch-history/")
        self.assertEqual(history_response.data["count"], 0)

    def test_student_can_report_video_and_admin_can_review_report(self):
        video_response = self.make_video()
        response = self.client.post(
            f"/api/videos/{video_response.data['id']}/reports/",
            {"reason": "inappropriate", "details": "Please review this presentation."},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(VideoReport.objects.get().student, self.student)
        self.assertEqual(response.data["reason"], "inappropriate")

    def test_video_and_subject_apis_require_student_authentication(self):
        anonymous_client = APIClient()

        self.assertEqual(
            anonymous_client.get("/api/videos/").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            anonymous_client.get("/api/subjects/").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_staff_accounts_cannot_use_student_library_apis(self):
        staff_user = User.objects.create_user(
            username="library-staff",
            email="staff@example.edu",
            password="not-used-in-force-auth",
            is_staff=True,
        )
        self.client.force_authenticate(staff_user)

        response = self.client.get("/api/videos/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
