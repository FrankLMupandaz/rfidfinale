# RFID Employee Time & Attendance Starter (Django + React + Postgres)

This repo is a production-minded starter for an RFID time and attendance system with:
- **Backend:** Django + Django REST Framework + JWT
- **Frontend:** React (Vite) + TypeScript
- **DB:** PostgreSQL
- **Deployment:** Docker for the API, Render Static Site for the dashboard, Render Postgres for data
- **Firmware example:** ESP32 reader that posts scans to the backend instead of Blynk

## What changed from the original starter

This version is adjusted so it can replace a Blynk-based reader workflow:
- the backend Docker image now includes the Django source code
- the API runs with **gunicorn** instead of Django's development server
- Render deployment is described in a root-level `render.yaml`
- the dashboard now includes an **Overtime Approvals** page
- event and report responses now include **late deduction** and **overtime payable** amounts
- an example ESP32 sketch is included under `firmware/` for direct backend ingest

## Local development

1. Copy the environment file:
```bash
cp .env.example .env
```

2. Start everything:
```bash
docker compose up --build
```

Services:
- Backend: http://localhost:8000
- Frontend: http://localhost:5173

## Render deployment

Render supports Docker-based web services, static sites, and managed Postgres databases. It can build from a Dockerfile in a repo, create a public web service for the backend, create a static site for the React frontend, and connect services to a managed Postgres database through environment variables and database connection strings. For React-style client-side routing, Render static sites need a rewrite to `/index.html`. See the official docs for Docker deploys, service types, Postgres, environment variables, and static-site rewrites.

### Recommended layout on Render
- **Backend:** Web Service using `backend/Dockerfile`
- **Frontend:** Static Site using the `frontend` directory
- **Database:** Render Postgres

### Fastest setup
1. Push this repo to GitHub.
2. In Render, create a new Blueprint from the repository root.
3. Fill in the placeholder environment variables:
   - `DJANGO_CORS_ALLOWED_ORIGINS`
   - `DJANGO_CSRF_TRUSTED_ORIGINS`
   - `VITE_API_BASE_URL`
4. Deploy the stack.
5. Create an admin user and a device, or enable demo seeding once.

## Device ingest API

Endpoint:
- `POST /api/device/events/ingest/`

Auth:
- Device API key in the request body: `device_id`, `api_key`

Example:
```bash
curl -X POST http://localhost:8000/api/device/events/ingest/   -H "Content-Type: application/json"   -d '{
    "device_id": 1,
    "api_key": "PASTE_DEVICE_API_KEY_HERE",
    "event_id": "1700000000-50139161-SCAN",
    "uid": "50139161",
    "device_timestamp": 1700000000,
    "reader_location": "Front Door"
  }'
```

### Idempotency and offline sync
- the device must send a stable `event_id` for each scan
- the backend keeps `AttendanceEvent.event_id` unique
- if the device replays a queued scan after reconnecting, the backend returns the existing event instead of creating a duplicate

## Dashboard workflow

The backend infers **IN** vs **OUT** from scan order for each employee, calculates:
- late minutes
- overtime minutes
- late deduction amount
- overtime payable amount

The dashboard lets you:
- manage departments, employees, cards, devices, and shifts
- review all scan events
- approve or reject overtime requests
- view late and overtime reports with money totals

## Firmware example

See:
- `firmware/esp32_render_dashboard/esp32_render_dashboard.ino`

That sketch removes Blynk and posts scan events directly to the backend while keeping:
- RFID scan handling
- LCD and buzzer feedback
- local offline queue in SPIFFS
- replay of queued events after reconnection

## Surviving Render's free 14-day database expiry

Render's free Postgres instance is deleted after 14 days, which wipes
employees, devices, RFID cards, shifts, and event history. This repo ships
two layers that keep a free-tier deployment usable across that boundary.

### 1. Self-ping keepalive

A background thread inside the gunicorn worker (`backend/core/keepalive.py`)
sends an HTTP GET to a random path on this service every 6–10 minutes with a
randomized user agent, so the web service never hits the 15-minute idle
threshold and never cold-starts. This is a Python port of the keepalive used
in `socials pipeline/src/keepalive.js`.

It is enabled by default. To disable it, set `KEEPALIVE_ENABLED=false`.
It auto-discovers the service URL from `RENDER_EXTERNAL_URL`; override with
`PING_URL` if you front the service with a custom domain.

### 2. Auto-backup to a private GitHub Gist

The same keepalive thread runs `python manage.py backup_db` every
`BACKUP_INTERVAL_HOURS` hours (default 12). The command does a
`dumpdata` of `auth.User`, `auth.Group`, and the `core` app, gzips it,
base64-encodes it, and PATCHes a single private gist.

When Render rolls a fresh empty Postgres after the 14-day expiry,
`entrypoint.sh` runs `restore_db --only-if-empty` after migrations, which
fetches the latest gist and `loaddata`s it back in before gunicorn starts.

#### One-time setup

1. **Create a GitHub personal access token** at
   <https://github.com/settings/tokens?type=beta> (fine-grained) — the only
   permission needed is **Account → Gists → Read and write**. Copy the token.
2. On Render → your service → Environment, set:
   - `BACKUP_GITHUB_TOKEN` = the token from step 1
   - leave `BACKUP_GIST_ID` empty for now
3. Trigger a deploy. The first time `backup_db` runs (≈12 h after boot, or
   trigger it manually via the Render shell with `python manage.py backup_db`),
   the log will print:
   `Backup created. Add BACKUP_GIST_ID=<id> to the service env vars...`
4. Copy that gist id into the `BACKUP_GIST_ID` env var and redeploy. From now
   on every backup overwrites the same gist, and `restore_db` knows where to
   pull from.

#### Tuning

- `BACKUP_INTERVAL_HOURS=6` for more frequent backups (more API calls; well
  under GitHub's 5000 req/hour limit for authenticated users).
- `BACKUP_INTERVAL_HOURS=0` to disable backup ticks (keepalive pings continue).
- A manual run is always available: `python manage.py backup_db` /
  `python manage.py restore_db` from the Render shell.

#### What is *not* covered

- Files saved to local disk are still ephemeral on Render free. The dumpdata
  payload only covers DB rows.
- If a deploy occurs *between* a wipe and the next scheduled backup, the
  restore will use the last known-good snapshot — anything created after that
  snapshot is lost. Lower `BACKUP_INTERVAL_HOURS` if that's a concern.

## Security notes

Do not commit real Wi-Fi passwords, device API keys, JWT secrets, or production URLs to GitHub.

## Frontend JWT note

For simplicity, the frontend keeps JWT tokens in localStorage and refreshes access tokens automatically when possible. For a stricter production setup, use short-lived access tokens with a hardened refresh-token strategy.
