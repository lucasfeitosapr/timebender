"""`spent`: time per task, project and day (decision 19). Pure; `now` is passed in.

Parallel entries each count in full (that is the point of several timers). Session
entries are kept apart: they are the outer timer to compare against.
"""

from __future__ import annotations

import dataclasses
import datetime as dt
from collections import defaultdict
from collections.abc import Iterable

from timebender.store.entries import Entry, EntryKind

ZERO = dt.timedelta(0)


def duration(entry: Entry, now: dt.datetime) -> dt.timedelta:
    """Time in the entry; a running one counts until `now`, a deleted one not at all."""
    if entry.deleted:
        return ZERO
    end = entry.stop if entry.stop is not None else now
    return max(end - entry.start, ZERO)


def spent_by_task(entries: Iterable[Entry], now: dt.datetime) -> dict[str, dt.timedelta]:
    totals: dict[str, dt.timedelta] = defaultdict(lambda: ZERO)
    for e in entries:
        if e.kind == "task" and e.task_id is not None and not e.deleted:
            totals[e.task_id] += duration(e, now)
    return dict(totals)


def spent_by_project(entries: Iterable[Entry], now: dt.datetime) -> dict[str, dt.timedelta]:
    totals: dict[str, dt.timedelta] = defaultdict(lambda: ZERO)
    for e in entries:
        if e.kind == "task" and e.project is not None and not e.deleted:
            totals[e.project] += duration(e, now)
    return dict(totals)


def spent_by_day(
    entries: Iterable[Entry],
    now: dt.datetime,
    tz: dt.tzinfo,
    kind: EntryKind = "task",
) -> dict[dt.date, dt.timedelta]:
    """Time per local day for one kind of entry, split at local midnight."""
    totals: dict[dt.date, dt.timedelta] = defaultdict(lambda: ZERO)
    for e in entries:
        if e.kind != kind or e.deleted:
            continue
        cursor = e.start.astimezone(tz)
        end = (e.stop if e.stop is not None else now).astimezone(tz)
        while cursor < end:
            midnight = dt.datetime.combine(
                cursor.date() + dt.timedelta(days=1), dt.time(), tzinfo=cursor.tzinfo
            )
            piece_end = min(end, midnight)
            totals[cursor.date()] += piece_end - cursor
            cursor = piece_end
    return dict(totals)


def clip(
    entries: Iterable[Entry], start: dt.datetime, end: dt.datetime, now: dt.datetime
) -> list[Entry]:
    """Entries trimmed to [start, end); running ones end at `now`. Deleted and empty dropped."""
    out: list[Entry] = []
    for e in entries:
        if e.deleted:
            continue
        lo = max(e.start, start)
        hi = min(e.stop if e.stop is not None else now, end)
        if hi > lo:
            out.append(dataclasses.replace(e, start=lo, stop=hi))
    return out
