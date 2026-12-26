import re
from urllib.parse import parse_qs, urlsplit

from django.core.exceptions import ValidationError


DRIVE_HOSTS = {"drive.google.com", "docs.google.com"}
DRIVE_ID_PATTERN = re.compile(r"[A-Za-z0-9_-]{10,}")
PATH_ID_PATTERN = re.compile(
    r"/(?:file|document|spreadsheets|presentation)/d/([A-Za-z0-9_-]{10,})(?:/|$)"
)


def extract_drive_file_id(value):
    if not isinstance(value, str) or not value.strip():
        raise ValidationError("Enter a Google Drive file URL.")

    url = value.strip()
    try:
        parsed = urlsplit(url)
        hostname = parsed.hostname
    except ValueError as error:
        raise ValidationError("Enter a valid Google Drive file URL.") from error

    if (
        parsed.scheme != "https"
        or hostname not in DRIVE_HOSTS
        or parsed.username
        or parsed.password
    ):
        raise ValidationError("Use an HTTPS link hosted by Google Drive.")

    match = PATH_ID_PATTERN.search(parsed.path)
    file_id = match.group(1) if match else parse_qs(parsed.query).get("id", [None])[0]

    if not file_id or not DRIVE_ID_PATTERN.fullmatch(file_id):
        raise ValidationError("The Google Drive link does not contain a valid file ID.")

    return file_id
