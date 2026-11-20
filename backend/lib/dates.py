"""Server-side date helpers. The pod clock is UTC — anchor "today" here, never in the browser."""

import os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo


def _now(tz: str | None = None) -> datetime:
    return datetime.now(ZoneInfo(tz or os.environ.get("APP_TZ", "UTC")))


def today_iso(tz: str | None = None) -> str:
    """Today's date as YYYY-MM-DD in `tz` (default: APP_TZ env, else UTC)."""
    return _now(tz).strftime("%Y-%m-%d")


def current_period(tz: str | None = None) -> str:
    """Current billing period as YYYY-MM in `tz` (default: APP_TZ env, else UTC)."""
    return _now(tz).strftime("%Y-%m")


def aware_utc(dt: datetime) -> datetime:
    """Normalise a naive BSON datetime to aware UTC (motor hands back naive datetimes)."""
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
