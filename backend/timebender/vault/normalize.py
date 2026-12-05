"""Turn raw frontmatter values into normalized ones (docs/DATA-MODEL.md)."""

from __future__ import annotations

import datetime as dt
import re
from collections.abc import Mapping
from typing import Any

from timebender.vault.models import Status

_STATUS_MAP: dict[str, Status] = {
    "backlog": "todo",
    "idea": "todo",
    "todo": "todo",
    "ready": "todo",
    "in progress": "in-progress",
    "in-progress": "in-progress",
    "in-taiga": "in-progress",
    "blocked": "blocked",
    "done": "done",
}

_ESTIMATE = re.compile(r"^(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?$")


def pick_raw_status(meta: Mapping[str, Any]) -> str | None:
    """status: → state: → status/<x> tag. First one present wins."""
    for key in ("status", "state"):
        value = meta.get(key)
        if value is not None and str(value).strip():
            return str(value).strip()
    tags = meta.get("tags")
    tag_list = [tags] if isinstance(tags, str) else tags if isinstance(tags, list) else []
    for tag in tag_list:
        text = str(tag).lstrip("#")
        if text.startswith("status/"):
            return text.removeprefix("status/")
    return None


def normalize_status(raw: str | None) -> Status:
    if raw is None:
        return "other"
    return _STATUS_MAP.get(raw.strip().lower(), "other")


def parse_date(value: object) -> dt.date | None:
    """Accepts YAML dates (unquoted) and ISO strings (quoted). Raises ValueError otherwise."""
    if value is None:
        return None
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    if isinstance(value, str):
        return dt.date.fromisoformat(value.strip())
    raise ValueError(f"not a date: {value!r}")


def parse_estimate_minutes(value: object) -> int | None:
    """'3h', '90m', '1h30m', '1.5h' → minutes. Bare numbers are ambiguous and rejected."""
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError(f"estimate must be text like '2h' or '45m', got {value!r}")
    text = value.strip().lower().replace(" ", "")
    match = _ESTIMATE.match(text)
    if not text or not match or not any(match.groups()):
        raise ValueError(f"estimate must look like '2h', '45m' or '1h30m', got {value!r}")
    hours, minutes = match.groups()
    return round(float(hours or 0) * 60) + int(minutes or 0)
