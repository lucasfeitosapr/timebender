"""Time entries from an append-only event log (DATA-MODEL "Time entries").

Pure: no I/O. `apply` checks one event against the current entries and returns new ones;
`replay` folds a whole log. The SQLite log (`log.py`) calls `apply` before writing, so a
refused event is never stored. Diagram: docs/logic/time-log.md
"""

from __future__ import annotations

import dataclasses
import datetime as dt
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Literal, get_args

EventKind = Literal["started", "stopped", "attached", "noted", "retimed", "deleted", "restored"]
EntryKind = Literal["task", "session"]

EVENT_KINDS: frozenset[str] = frozenset(get_args(EventKind))


class LogError(ValueError):
    """An event that breaks a rule. Refused, never written."""


@dataclass(frozen=True)
class Event:
    entry_id: str
    kind: EventKind
    data: Mapping[str, Any]
    seq: int = 0  # set by the log: writing order
    recorded_at: dt.datetime | None = None


@dataclass(frozen=True)
class Entry:
    id: str
    kind: EntryKind
    start: dt.datetime  # UTC
    stop: dt.datetime | None  # None while running
    task_id: str | None
    task_title: str | None  # title when attached: history survives a rename
    project: str | None
    note: str | None
    deleted: bool = False

    @property
    def is_running(self) -> bool:
        return self.stop is None and not self.deleted


def instant(value: object, field: str) -> dt.datetime:
    """ISO 8601 string with a timezone → aware UTC datetime."""
    if not isinstance(value, str):
        raise LogError(f"{field}: expected an ISO 8601 time, got {value!r}")
    try:
        parsed = dt.datetime.fromisoformat(value)
    except ValueError as err:
        raise LogError(f"{field}: not an ISO 8601 time: {value!r}") from err
    if parsed.tzinfo is None:
        raise LogError(f"{field}: time needs a timezone: {value!r}")
    return parsed.astimezone(dt.timezone.utc)


def _text(data: Mapping[str, Any], key: str) -> str | None:
    value = data.get(key)
    if value is not None and not isinstance(value, str):
        raise LogError(f"{key}: expected text, got {value!r}")
    return value or None


def _session_running(entries: Mapping[str, Entry], other_than: str) -> bool:
    return any(
        e.kind == "session" and e.is_running and e.id != other_than for e in entries.values()
    )


def apply(entries: Mapping[str, Entry], event: Event) -> dict[str, Entry]:
    """The entries after `event`; raises LogError if the event breaks a rule."""
    if event.kind not in EVENT_KINDS:
        raise LogError(f"unknown event kind {event.kind!r}")
    out = dict(entries)
    data = event.data
    current = entries.get(event.entry_id)

    if event.kind == "started":
        if current is not None:
            raise LogError(f"entry {event.entry_id} already started")
        kind = data.get("kind", "task")
        if kind not in ("task", "session"):
            raise LogError(f"unknown entry kind {kind!r}")
        if kind == "session" and _session_running(entries, event.entry_id):
            raise LogError("a session timer is already running")
        out[event.entry_id] = Entry(
            id=event.entry_id,
            kind=kind,
            start=instant(data.get("start"), "start"),
            stop=None,
            task_id=_text(data, "task_id") if kind == "task" else None,
            task_title=_text(data, "task_title") if kind == "task" else None,
            project=_text(data, "project") if kind == "task" else None,
            note=_text(data, "note"),
        )
        return out

    if current is None:
        raise LogError(f"unknown entry {event.entry_id}")
    if current.deleted and event.kind != "restored":
        raise LogError(f"entry {current.id} is deleted")

    if event.kind == "stopped":
        if current.stop is not None:
            raise LogError(f"entry {current.id} is already stopped")
        stopped_at = instant(data.get("stop"), "stop")
        if stopped_at < current.start:
            raise LogError("stop is before start")
        out[current.id] = dataclasses.replace(current, stop=stopped_at)
    elif event.kind == "attached":
        if current.kind == "session":
            raise LogError("a session timer takes no task or project")
        out[current.id] = dataclasses.replace(
            current,
            task_id=_text(data, "task_id"),
            task_title=_text(data, "task_title"),
            project=_text(data, "project"),
        )
    elif event.kind == "noted":
        out[current.id] = dataclasses.replace(current, note=_text(data, "note"))
    elif event.kind == "retimed":
        if "start" not in data and "stop" not in data:
            raise LogError("retime needs a start or a stop")
        start = instant(data["start"], "start") if "start" in data else current.start
        stop = current.stop
        if "stop" in data:
            if current.stop is None:
                raise LogError("a running entry is stopped with a stop event, not a retime")
            stop = instant(data["stop"], "stop")
        if stop is not None and stop < start:
            raise LogError("stop is before start")
        out[current.id] = dataclasses.replace(current, start=start, stop=stop)
    elif event.kind == "deleted":
        out[current.id] = dataclasses.replace(current, deleted=True)
    else:  # restored
        if not current.deleted:
            raise LogError(f"entry {current.id} is not deleted")
        if (
            current.kind == "session"
            and current.stop is None
            and _session_running(entries, current.id)
        ):
            raise LogError("a session timer is already running")
        out[current.id] = dataclasses.replace(current, deleted=False)
    return out


def replay(events: Iterable[Event]) -> dict[str, Entry]:
    entries: dict[str, Entry] = {}
    for event in events:
        entries = apply(entries, event)
    return entries


def running(entries: Mapping[str, Entry]) -> list[Entry]:
    """Running entries, oldest start first."""
    return sorted((e for e in entries.values() if e.is_running), key=lambda e: (e.start, e.id))
