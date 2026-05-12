#!/usr/bin/env sh
set -e

if [ -n "${DATABASE_HOST:-}" ]; then
  echo "Waiting for database host ${DATABASE_HOST}:${DATABASE_PORT:-5432}..."
  while ! nc -z "${DATABASE_HOST}" "${DATABASE_PORT:-5432}"; do
    sleep 1
  done
  echo "Database host is reachable."
fi

python manage.py migrate --noinput
python manage.py collectstatic --noinput

# If Render's free Postgres was deleted (14-day expiry) and a fresh empty DB
# was attached, rehydrate from the last GitHub Gist backup before seeding.
# Safe no-op when BACKUP_GITHUB_TOKEN/BACKUP_GIST_ID are unset.
python manage.py restore_db --only-if-empty || true

if [ "${SEED_DEMO_DATA:-0}" = "1" ]; then
  python manage.py seed_demo_data || true
fi

exec gunicorn rfid_attendance.wsgi:application --bind 0.0.0.0:${PORT:-10000} --workers ${GUNICORN_WORKERS:-2}
