"""Self-ping keepalive thread for Render free web services.

Mirrors the Node implementation in ../socials pipeline/src/keepalive.js — picks
a random path and user agent on a randomized 6-10 minute interval so the
service never goes 15 minutes idle (Render free spin-down threshold).

The same thread also drives the periodic GitHub Gist backup so the 14-day
free Postgres expiry can be recovered from on the next deploy.
"""

import json
import logging
import os
import random
import string
import threading
import time
import urllib.request
from urllib.error import URLError

logger = logging.getLogger(__name__)

MIN_SECONDS = 6 * 60
MAX_SECONDS = 10 * 60

PING_PATHS = [
    "/api/health/",
    "/api/dashboard/summary/",
    "/",
]

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0",
]

_thread_started = False
_lock = threading.Lock()


def _log(event, **fields):
    logger.info(json.dumps({"event": event, **fields}))


def _resolve_base_url():
    explicit = os.environ.get("PING_URL") or os.environ.get("KEEPALIVE_URL")
    if explicit:
        return explicit.rstrip("/")
    render_url = os.environ.get("RENDER_EXTERNAL_URL")
    if render_url:
        return render_url.rstrip("/")
    return None


def _next_delay():
    return random.randint(MIN_SECONDS, MAX_SECONDS)


def _cache_buster():
    return "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


def _ping_once(base_url):
    path = random.choice(PING_PATHS)
    url = f"{base_url}{path}?_k={_cache_buster()}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": random.choice(USER_AGENTS),
            "Accept": "text/html,application/json;q=0.9,*/*;q=0.8",
            "Cache-Control": "no-cache",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            _log("keepalive_ping", url=url, status=resp.status)
    except URLError as exc:
        # Auth-gated endpoints return non-2xx but still wake the service —
        # that's a successful keepalive, not a failure.
        status = getattr(exc, "code", None)
        if status:
            _log("keepalive_ping", url=url, status=status)
        else:
            _log("keepalive_ping_failed", url=url, detail=str(exc))
    except Exception as exc:  # noqa: BLE001
        _log("keepalive_ping_failed", url=url, detail=str(exc))


def _maybe_backup(counter):
    """Trigger a Gist backup every BACKUP_INTERVAL_HOURS hours of wall time."""

    interval_hours = float(os.environ.get("BACKUP_INTERVAL_HOURS", "12"))
    if interval_hours <= 0:
        return
    if not os.environ.get("BACKUP_GITHUB_TOKEN"):
        return

    avg_ping_minutes = (MIN_SECONDS + MAX_SECONDS) / 2 / 60
    pings_per_backup = max(1, round((interval_hours * 60) / avg_ping_minutes))
    if counter % pings_per_backup != 0:
        return

    try:
        from django.core.management import call_command

        call_command("backup_db")
    except Exception as exc:  # noqa: BLE001
        _log("keepalive_backup_failed", detail=str(exc))


def _loop(base_url):
    counter = 0
    while True:
        time.sleep(_next_delay())
        counter += 1
        _ping_once(base_url)
        _maybe_backup(counter)


def start_keepalive():
    global _thread_started
    with _lock:
        if _thread_started:
            return
        if os.environ.get("KEEPALIVE_ENABLED", "true").lower() == "false":
            _log("keepalive_disabled", reason="KEEPALIVE_ENABLED=false")
            return
        base_url = _resolve_base_url()
        if not base_url:
            _log(
                "keepalive_skipped",
                reason="No PING_URL, KEEPALIVE_URL, or RENDER_EXTERNAL_URL set.",
            )
            return

        thread = threading.Thread(
            target=_loop, args=(base_url,), name="keepalive", daemon=True
        )
        thread.start()
        _thread_started = True
        _log(
            "keepalive_started",
            baseUrl=base_url,
            windowMinutes=[MIN_SECONDS // 60, MAX_SECONDS // 60],
        )
