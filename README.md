# ClassVault

ClassVault is a private student presentation-video platform. Video files are
hosted externally while ClassVault stores presentation details and video links.

## Project status

The Django backend includes JWT student registration/login, student profiles,
subjects, videos, video reports, student-capacity enforcement, and Django
admin management. The React frontend includes landing, registration, login,
dashboard, all subjects, video library, video submission and editing, video
playback, and profile routes.

The frontend expects these Django API routes under `/api`:

- `POST /token/` and `POST /token/refresh/` for JWT authentication
- `POST /accounts/register/`, `GET/PATCH /accounts/me/`
- `POST /accounts/password-reset/` and
  `POST /accounts/password-reset/confirm/`
- `GET /subjects/` and `GET /subjects/{id}/`
- `GET /videos/`, `GET /videos/{id}/`, `POST /videos/`, and `PATCH /videos/{id}/`
- `POST /videos/{id}/reports/`

The frontend uses `http://127.0.0.1:8000/api/` by default. Set
`VITE_API_BASE_URL` in a frontend `.env` file to use a different API base URL.
Student accounts are capped at 300 (staff and superuser accounts are excluded).
Students register with a unique roll number, full name, email, year, section,
admission year, and password. Existing accounts keep their existing IDs and
roll-number values (formerly stored as usernames); existing students' new
academic profile fields remain blank until updated.

Students can browse subjects by name or code, filter and search the video
library, submit video titles, subjects, and video links, and edit their own
videos. Video edits update the original record and preserve the uploader and
creation time. Existing Google Drive links continue to be validated and played.
Watch history access has been removed; its existing database table and records
are retained.

Staff create, edit, and delete subjects (with unique subject codes) and manage
videos in Django admin at <http://127.0.0.1:8000/admin/>. Video records can be
hidden from or restored to the student library there. Subject deletion is
blocked while videos reference it, preserving those records.
Authorized staff can also search and edit user accounts, manage student
academic details, and activate or deactivate selected accounts. Individual
and bulk user deletion use Django's confirmation screens; superuser and
currently signed-in administrator accounts are protected from deletion.

### Test the subject and video workflow

1. Apply migrations with `python manage.py migrate`, then sign in to Django
   admin and add a subject with a unique code, name, and description.
2. Sign in to the frontend as a registered student and open **All subjects**.
   Subject cards show their codes and open that subject's presentation library.
3. Open **Submit presentation** and provide the title, subject, optional
   description and date, and a valid HTTPS video file link. ClassVault stores
   the link and metadata; it does not receive the video file.
4. Use Django admin's video actions to hide or restore submitted videos.

### Requirements

- Python 3.10 or newer
- Node.js 20 or newer and npm

### Start the backend (Windows PowerShell)

From the project root:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend\.env` and replace `DJANGO_SECRET_KEY` with a long random value.
For example, generate one with:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Paste the generated value after `DJANGO_SECRET_KEY=` in `.env`. Then initialize
the development database and start Django:

```powershell
python manage.py migrate
python manage.py runserver
```

The Django admin is available at <http://127.0.0.1:8000/admin/>.
In debug mode, password reset emails are printed by Django's console email
backend. Configure `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`,
`EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, and
`DEFAULT_FROM_EMAIL` in `backend\.env` to send real email, and set
`PASSWORD_RESET_URL` to the frontend reset-password route for the deployment.
Profile pictures are limited to 4 KB (4096 bytes); the browser resizes and
compresses JPG, JPEG, and PNG images before upload. Local development stores
them under `backend\media\`; Vercel uses Neon Object Storage when configured.

### Start the frontend

Open a second PowerShell window from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally <http://localhost:5173/>).
Start Django as well for login, registration, and library data requests.

### PostgreSQL configuration

SQLite is used by default for local development. To connect to Neon or another
PostgreSQL database, set `DB_URL` in `backend\.env` to the provider's
PostgreSQL connection string. For Neon, use the connection string with SSL
enabled (typically `?sslmode=require`). The PostgreSQL driver is included in
`requirements.txt`. Existing configurations using `DB_ENGINE` and the separate
`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` variables continue
to work when `DB_URL` is not set.

### Deploy with Vercel

The root `vercel.json` deploys `backend/` as the Django service and `frontend/`
as the Vite service. The frontend uses the same-origin `/api/` path in
production; Vercel routes API, Django admin, and `/static/` requests to the
backend and all other paths to the frontend. Django static files are collected
into `backend\staticfiles\` for Vercel to serve.

Configure these environment variables for the **backend** service in Vercel:

- `DJANGO_SECRET_KEY`: a strong, unique secret
- `DJANGO_DEBUG=false`
- `DJANGO_ALLOWED_HOSTS`: the Vercel hostname(s), comma-separated
- `DB_URL`: the Neon PostgreSQL connection string
- `FRONTEND_URL`: the deployed frontend origin, used for password-reset links
- `NEON_STORAGE_BUCKET=profile-pictures`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`,
  `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`: Neon Object Storage bucket
  and credentials

Configure SMTP variables as well if password-reset email should be sent.
Create the Neon bucket and storage credential on the same Neon branch used by
the application, then add their values as backend-service environment
variables in Vercel. Neon does not automatically add object-storage variables
to Vercel, so configure them there manually. Set `NEON_STORAGE_BUCKET` to
`profile-pictures`; use the S3 endpoint, region, access key ID, and secret
access key provided by Neon. The bucket can stay private: Django generates
signed image URLs. Local development continues to use filesystem storage when
`NEON_STORAGE_BUCKET` is unset. Vercel deployments fail at startup if the
bucket is not configured, preventing profile-picture uploads from silently
using ephemeral local storage.

## Google Drive note

An embedded Drive player depends on Google Drive sharing permissions. The
viewer must have access to the video; an embed does not bypass those
permissions. Embedding also does not prevent downloading or screen recording.
