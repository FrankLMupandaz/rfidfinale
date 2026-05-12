"""Dump app data to a private GitHub Gist.

Render's free Postgres is wiped after 14 days. This command serializes the
database to JSON via Django's ``dumpdata``, gzips it, base64-encodes the bytes
so they survive GitHub's text-only Gist storage, and uploads to a single Gist
that gets overwritten on each backup. ``restore_db`` is the inverse operation
and is invoked from ``entrypoint.sh`` whenever a fresh Postgres comes up empty.

Required env vars:
    BACKUP_GITHUB_TOKEN  GitHub PAT with the "gist" scope only.
    BACKUP_GIST_ID       Optional. If unset, a new gist is created and its id
                         is printed; set it as env var to reuse the gist.
"""

import base64
import gzip
import io
import json
import os
import urllib.request
from urllib.error import HTTPError, URLError

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError


GIST_FILENAME = "rfid_attendance_backup.json.gz.b64"
API_BASE = "https://api.github.com"
DUMP_TARGETS = ("auth.User", "auth.Group", "core")


def _github_request(url, method, token, payload=None):
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        url,
        data=body,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "rfid-attendance-backup",
            "X-GitHub-Api-Version": "2022-11-28",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


class Command(BaseCommand):
    help = "Back up the database to a private GitHub Gist (gzip+base64 JSON)."

    def handle(self, *args, **options):
        token = os.environ.get("BACKUP_GITHUB_TOKEN")
        if not token:
            raise CommandError("BACKUP_GITHUB_TOKEN env var is required.")

        buf = io.StringIO()
        call_command(
            "dumpdata",
            *DUMP_TARGETS,
            "--natural-foreign",
            "--natural-primary",
            "--indent",
            "0",
            stdout=buf,
        )
        raw = buf.getvalue().encode("utf-8")
        compressed = gzip.compress(raw)
        encoded = base64.b64encode(compressed).decode("ascii")

        payload = {
            "description": "RFID attendance auto-backup (gzip+base64 dumpdata)",
            "public": False,
            "files": {GIST_FILENAME: {"content": encoded}},
        }

        gist_id = os.environ.get("BACKUP_GIST_ID")
        try:
            if gist_id:
                _github_request(f"{API_BASE}/gists/{gist_id}", "PATCH", token, payload)
                self.stdout.write(
                    self.style.SUCCESS(
                        f"Backup written to gist {gist_id} "
                        f"({len(raw)} bytes raw → {len(encoded)} bytes base64)."
                    )
                )
            else:
                resp = _github_request(f"{API_BASE}/gists", "POST", token, payload)
                self.stdout.write(
                    self.style.SUCCESS(
                        f"Backup created. Add BACKUP_GIST_ID={resp['id']} to the "
                        f"service env vars so future backups reuse this gist."
                    )
                )
        except HTTPError as exc:
            try:
                detail = exc.read().decode("utf-8", errors="replace")
            except Exception:  # noqa: BLE001
                detail = str(exc)
            raise CommandError(f"GitHub API HTTP {exc.code}: {detail}") from exc
        except URLError as exc:
            raise CommandError(f"GitHub API call failed: {exc}") from exc
