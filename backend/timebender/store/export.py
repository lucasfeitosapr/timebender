"""CSV export (milestone 2, step 08): one row per entry, oldest first, local times.

Deleted entries are left out; a running entry has no stop and its minutes so far. The file
starts with a BOM so Excel reads accents right, and a cell starting with = + - @ gets a
leading ' so a spreadsheet never runs it as a formula.
"""

from __future__ import annotations

import csv
import datetime as dt
import io
from collections.abc import Iterable

from timebender.store.entries import Entry
from timebender.store.spent import duration

COLUMNS = ("date", "start", "stop", "minutes", "kind", "project", "task", "task_id", "note")


def _safe(value: str | None) -> str:
    if not value:
        return ""
    return f"'{value}" if value[0] in "=+-@" else value


def _local(t: dt.datetime, tz: dt.tzinfo) -> str:
    return t.astimezone(tz).strftime("%Y-%m-%d %H:%M")


def entries_csv(entries: Iterable[Entry], now: dt.datetime, tz: dt.tzinfo) -> str:
    buf = io.StringIO()
    out = csv.writer(buf, lineterminator="\r\n")
    out.writerow(COLUMNS)
    for e in sorted((e for e in entries if not e.deleted), key=lambda e: (e.start, e.id)):
        out.writerow(
            [
                e.start.astimezone(tz).date().isoformat(),
                _local(e.start, tz),
                _local(e.stop, tz) if e.stop else "",
                round(duration(e, now).total_seconds() / 60),
                e.kind,
                _safe(e.project),
                _safe(e.task_title),
                _safe(e.task_id),
                _safe(e.note),
            ]
        )
    return "﻿" + buf.getvalue()
