"""Time API (milestone 2, step 02): the HTTP shell over the time log.

The log opens per request, so starting the server creates nothing; the data folder appears
with the first time request. Rules live in `store/entries.py`; here: defaults (now),
the vault lookup for a task's title and project, no times in the future, HTTP errors
(404 unknown entry, 409 a rule says no, 422 bad input). Diagram: docs/logic/time-api.md
"""

from __future__ import annotations

import datetime as dt
import logging
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from timebender.api.schemas import (
    AttachIn,
    BackupOut,
    BackupsOut,
    DayOut,
    EntryOut,
    NoteIn,
    RangeOut,
    RetimeIn,
    SpentOut,
    StartIn,
    StopIn,
)
from timebender.config import Settings
from timebender.store.backup import (
    KEEP_DAYS,
    Backup,
    BackupError,
    backup_now,
    daily_backup,
    list_backups,
)
from timebender.store.entries import Entry, EventKind, LogError
from timebender.store.export import entries_csv
from timebender.store.log import TimeLog, new_entry_id
from timebender.store.spent import (
    clip,
    duration,
    spent_by_day,
    spent_by_project,
    spent_by_task,
)
from timebender.vault import scan_vault

logger = logging.getLogger("timebender")

Clock = Callable[[], dt.datetime]

LOG_FILE = "timebender.db"
FUTURE_SLACK = dt.timedelta(minutes=1)  # clocks drift a little between browser and server
MAX_RANGE_DAYS = 366  # History asks for a week; a year is the most one request reads


def _iso(t: dt.datetime) -> str:
    return t.astimezone(dt.timezone.utc).isoformat()


def _seconds(td: dt.timedelta) -> int:
    return int(td.total_seconds())


def _spent(entries: list[Entry], now: dt.datetime) -> SpentOut:
    """Totals over entries already clipped to a window."""

    def total(kind: str) -> int:
        return _seconds(sum((duration(e, now) for e in entries if e.kind == kind), dt.timedelta()))

    return SpentOut(
        tasks=total("task"),
        session=total("session"),
        by_task={k: _seconds(v) for k, v in spent_by_task(entries, now).items()},
        by_project={k: _seconds(v) for k, v in spent_by_project(entries, now).items()},
    )


def _touching(
    entries: list[Entry], lo: dt.datetime, hi: dt.datetime, now: dt.datetime
) -> list[Entry]:
    """Entries with any time inside [lo, hi), oldest first."""
    return sorted(
        (e for e in entries if e.start < hi and (e.stop if e.stop is not None else now) >= lo),
        key=lambda e: (e.start, e.id),
    )


def time_router(settings: Settings, clock: Clock) -> APIRouter:
    router = APIRouter(prefix="/api/time")
    db = settings.data / LOG_FILE
    backed_up_on: list[dt.date] = []  # the day the daily copy was checked (step 08)

    def local_now() -> dt.datetime:
        return clock().astimezone()  # backups are named by the machine's wall clock

    def daily() -> None:
        """The day's backup, before the first use of the log each day. Never blocks a request."""
        now = local_now()
        if backed_up_on == [now.date()] or not db.is_file():
            return
        try:
            daily_backup(db, settings.backups, now)
        except (OSError, BackupError) as err:
            logger.warning("timebender: daily backup failed: %s", err)
        backed_up_on[:] = [now.date()]

    @contextmanager
    def open_log() -> Iterator[TimeLog]:
        daily()
        with TimeLog(db) as time_log:
            yield time_log

    def task_info(task_id: str) -> tuple[str, str | None]:
        for t in scan_vault(settings.vault).tasks:
            if t.id == task_id:
                return t.title, t.project
        raise HTTPException(422, f"no task {task_id!r} in the vault")

    def not_future(t: dt.datetime | None, field: str) -> None:
        if t is not None and t > clock() + FUTURE_SLACK:
            raise HTTPException(422, f"{field} is in the future")

    def existing(log: TimeLog, entry_id: str) -> Entry:
        entry = log.entries().get(entry_id)
        if entry is None:
            raise HTTPException(404, f"no entry {entry_id}")
        return entry

    def write(log: TimeLog, entry_id: str, kind: EventKind, data: dict[str, Any]) -> EntryOut:
        try:
            log.append(entry_id, kind, data, now=clock())
        except LogError as err:
            raise HTTPException(409, str(err)) from err
        return EntryOut.of(log.entries()[entry_id], clock())

    def attach_data(task_id: str | None, project: str | None) -> dict[str, Any]:
        if task_id is None:
            return {"task_id": None, "task_title": None, "project": project}
        title, task_project = task_info(task_id)
        return {"task_id": task_id, "task_title": title, "project": task_project}

    @router.get("/day")
    def day(
        date: dt.date,
        tz_offset: Annotated[int, Query(ge=-14 * 60, le=14 * 60)] = 0,
    ) -> DayOut:
        """One local day: `tz_offset` is minutes east of UTC (the browser's offset)."""
        now = clock()
        tz = dt.timezone(dt.timedelta(minutes=tz_offset))
        lo = dt.datetime.combine(date, dt.time(), tzinfo=tz)
        hi = lo + dt.timedelta(days=1)
        with open_log() as log:
            entries = [e for e in log.entries().values() if not e.deleted]
        running = sorted((e for e in entries if e.is_running), key=lambda e: (e.start, e.id))
        return DayOut(
            date=date,
            now=now,
            entries=[EntryOut.of(e, now) for e in _touching(entries, lo, hi, now)],
            running=[EntryOut.of(e, now) for e in running],
            spent=_spent(clip(entries, lo, hi, now), now),
        )

    @router.get("/range")
    def range_(
        start: dt.date,
        end: dt.date,
        tz_offset: Annotated[int, Query(ge=-14 * 60, le=14 * 60)] = 0,
    ) -> RangeOut:
        """Local days `start` to `end` (both included): the History tab, a week by default."""
        if end < start:
            raise HTTPException(422, "end is before start")
        if (end - start).days + 1 > MAX_RANGE_DAYS:
            raise HTTPException(422, f"at most {MAX_RANGE_DAYS} days at once")
        now = clock()
        tz = dt.timezone(dt.timedelta(minutes=tz_offset))
        lo = dt.datetime.combine(start, dt.time(), tzinfo=tz)
        hi = dt.datetime.combine(end + dt.timedelta(days=1), dt.time(), tzinfo=tz)
        with open_log() as log:
            entries = [e for e in log.entries().values() if not e.deleted]
        clipped = clip(entries, lo, hi, now)
        days = spent_by_day(clipped, now, tz, kind="task")
        return RangeOut(
            start=start,
            end=end,
            now=now,
            entries=[EntryOut.of(e, now) for e in _touching(entries, lo, hi, now)],
            spent=_spent(clipped, now),
            by_day={d: _seconds(v) for d, v in sorted(days.items()) if start <= d <= end and v},
        )

    @router.post("/entries")
    def start(body: StartIn) -> EntryOut:
        """Start a timer (nothing attached is fine); with `stop`, add a past entry."""
        now = clock()
        begin = body.start or now
        not_future(begin, "start")
        not_future(body.stop, "stop")
        if body.stop is not None and body.stop < begin:
            raise HTTPException(409, "stop is before start")
        if body.kind == "session" and (body.task_id or body.project):
            raise HTTPException(422, "a session timer takes no task or project")
        data: dict[str, Any] = {"start": _iso(begin), "kind": body.kind, "note": body.note}
        if body.kind == "task":
            data |= attach_data(body.task_id, body.project)
        entry_id = new_entry_id()
        with open_log() as log:
            out = write(log, entry_id, "started", data)
            if body.stop is not None:
                out = write(log, entry_id, "stopped", {"stop": _iso(body.stop)})
        return out

    @router.post("/entries/{entry_id}/stop")
    def stop(entry_id: str, body: StopIn) -> EntryOut:
        at = body.at or clock()
        not_future(at, "stop")
        with open_log() as log:
            existing(log, entry_id)
            return write(log, entry_id, "stopped", {"stop": _iso(at)})

    @router.post("/entries/{entry_id}/attach")
    def attach(entry_id: str, body: AttachIn) -> EntryOut:
        data = attach_data(body.task_id, body.project)
        with open_log() as log:
            existing(log, entry_id)
            return write(log, entry_id, "attached", data)

    @router.post("/entries/{entry_id}/note")
    def note(entry_id: str, body: NoteIn) -> EntryOut:
        with open_log() as log:
            existing(log, entry_id)
            return write(log, entry_id, "noted", {"note": body.note})

    @router.post("/entries/{entry_id}/retime")
    def retime(entry_id: str, body: RetimeIn) -> EntryOut:
        not_future(body.start, "start")
        not_future(body.stop, "stop")
        data: dict[str, Any] = {}
        if body.start is not None:
            data["start"] = _iso(body.start)
        if body.stop is not None:
            data["stop"] = _iso(body.stop)
        with open_log() as log:
            existing(log, entry_id)
            return write(log, entry_id, "retimed", data)

    @router.post("/entries/{entry_id}/continue")
    def continue_(entry_id: str) -> EntryOut:
        """A new running entry with the same kind, task, project and note."""
        with open_log() as log:
            old = existing(log, entry_id)
            if old.deleted:
                raise HTTPException(409, f"entry {entry_id} is deleted")
            data = {
                "start": _iso(clock()),
                "kind": old.kind,
                "task_id": old.task_id,
                "task_title": old.task_title,
                "project": old.project,
                "note": old.note,
            }
            return write(log, new_entry_id(), "started", data)

    @router.post("/entries/{entry_id}/delete")
    def delete(entry_id: str) -> EntryOut:
        with open_log() as log:
            existing(log, entry_id)
            return write(log, entry_id, "deleted", {})

    @router.post("/entries/{entry_id}/restore")
    def restore(entry_id: str) -> EntryOut:
        with open_log() as log:
            existing(log, entry_id)
            return write(log, entry_id, "restored", {})

    def backup_out(b: Backup) -> BackupOut:
        return BackupOut(name=b.name, size=b.size, created=b.created)

    @router.get("/backups")
    def backups() -> BackupsOut:
        daily()
        return BackupsOut(
            backups=[backup_out(b) for b in list_backups(settings.backups)], keep_days=KEEP_DAYS
        )

    @router.post("/backups")
    def back_up_now() -> BackupOut:
        try:
            return backup_out(backup_now(db, settings.backups, local_now()))
        except BackupError as err:
            raise HTTPException(409, str(err)) from err

    @router.get("/export.csv")
    def export_csv(
        start: dt.date | None = None,
        end: dt.date | None = None,
        tz_offset: Annotated[int, Query(ge=-14 * 60, le=14 * 60)] = 0,
    ) -> Response:
        """Every entry as CSV, or those touching local days `start` to `end` (both or none)."""
        if (start is None) != (end is None):
            raise HTTPException(422, "give both start and end, or neither")
        now = clock()
        tz = dt.timezone(dt.timedelta(minutes=tz_offset))
        with open_log() as time_log:
            entries = [e for e in time_log.entries().values() if not e.deleted]
        if start is not None and end is not None:
            if end < start:
                raise HTTPException(422, "end is before start")
            lo = dt.datetime.combine(start, dt.time(), tzinfo=tz)
            hi = dt.datetime.combine(end + dt.timedelta(days=1), dt.time(), tzinfo=tz)
            entries = _touching(entries, lo, hi, now)
            name = f"timebender-{start}-to-{end}.csv"
        else:
            name = "timebender-all.csv"
        return Response(
            entries_csv(entries, now, tz),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{name}"'},
        )

    return router
