import os
import sys

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "rfid_attendance.settings")
application = get_wsgi_application()

# Only spin up the keepalive when actually serving HTTP — never during
# `manage.py migrate`, `collectstatic`, `seed_demo_data`, or test runs.
if "manage.py" not in (sys.argv[0] if sys.argv else ""):
    try:
        from core.keepalive import start_keepalive

        start_keepalive()
    except Exception as exc:  # noqa: BLE001
        print(f"[wsgi] keepalive failed to start: {exc}", file=sys.stderr)
