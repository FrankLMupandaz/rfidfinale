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

## Security notes

Do not commit real Wi-Fi passwords, device API keys, JWT secrets, or production URLs to GitHub.

## Frontend JWT note

For simplicity, the frontend keeps JWT tokens in localStorage and refreshes access tokens automatically when possible. For a stricter production setup, use short-lived access tokens with a hardened refresh-token strategy.
