"""Restore the database from a GitHub Gist backup.

Inverse of ``backup_db``. Used with ``--only-if-empty`` in ``entrypoint.sh`` so
a freshly-created Render Postgres (e.g. after the 14-day free expiry) is
automatically rehydrated from the last backup before gunicorn boots.
"""

import base64
import gzip
import json
import os
import tempfile
import urllib.request
from urllib.error import HTTPError, URLError

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError


GIST_FILENAME = "rfid_attendance_backup.json.gz.b64"
API_BASE = "https://api.github.com"


def _fetch_gist(gist_id, token):
    req = urllib.request.Request(
        f"{API_BASE}/gists/{gist_id}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "rfid-attendance-restore",
            "X-GitHub-Api-Version": "2022-11-28",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _db_is_empty():
    from core.models import Department, Employee

    return not (Employee.objects.exists() or Department.objects.exists())


class Command(BaseCommand):
    help = "Restore the database from the GitHub Gist backup."

    def add_arguments(self, parser):
        parser.add_argument(
            "--only-if-empty",
            action="store_true",
            help="Skip restore if Employee or Department rows already exist.",
        )

    def handle(self, *args, **options):
        token = os.environ.get("BACKUP_GITHUB_TOKEN")
        gist_id = os.environ.get("BACKUP_GIST_ID")
        if not token or not gist_id:
            self.stdout.write(
                "BACKUP_GITHUB_TOKEN / BACKUP_GIST_ID not set — skipping restore."
            )
            return

        if options["only_if_empty"] and not _db_is_empty():
            self.stdout.write("Database already has data — skipping restore.")
            return

        try:
            gist = _fetch_gist(gist_id, token)
        except HTTPError as exc:
            raise CommandError(f"GitHub API HTTP {exc.code}: {exc.reason}") from exc
        except URLError as exc:
            raise CommandError(f"Failed to fetch gist: {exc}") from exc

        file_entry = (gist.get("files") or {}).get(GIST_FILENAME)
        if not file_entry:
            raise CommandError(f"Gist {gist_id} has no file {GIST_FILENAME}.")

        content = file_entry.get("content") or ""
        if file_entry.get("truncated"):
            raw_url = file_entry.get("raw_url")
            if not raw_url:
                raise CommandError("Gist file truncated and raw_url missing.")
            with urllib.request.urlopen(raw_url, timeout=60) as resp:
                content = resp.read().decode("ascii")

        try:
            compressed = base64.b64decode(content)
            decompressed = gzip.decompress(compressed)
        except Exception as exc:  # noqa: BLE001
            raise CommandError(f"Backup payload could not be decoded: {exc}") from exc

        tmp = tempfile.NamedTemporaryFile("wb", suffix=".json", delete=False)
        try:
            tmp.write(decompressed)
            tmp.close()
            call_command("loaddata", tmp.name, verbosity=1)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Restored {len(decompressed)} bytes of fixtures from gist {gist_id}."
                )
            )
        finally:
            try:
                os.unlink(tmp.name)
            except OSError:
                pass
