"""API response models. The contract the frontend mirrors in src/lib/api/types.ts.

Kept separate from vault/models.py on purpose: the core stays free of web types,
and the API can change shape without touching the reader.
"""

from __future__ import annotations

import datetime as dt

from pydantic import AwareDatetime, BaseModel

from timebender.store.entries import Entry, EntryKind
from timebender.store.spent import duration
from timebender.vault.models import Issue, Project, Status, Task, VaultSnapshot


class TaskOut(BaseModel):
    id: str
    title: str
    project: str | None
    status: Status
    status_raw: str | None
    start: dt.date | None
    end: dt.date | None
    estimate_minutes: int | None
    updated: dt.date | None
    rev: str  # SHA-256 of the note's bytes; send it back as If-Match to change the dates

    @classmethod
    def of(cls, t: Task) -> TaskOut:
        return cls(
            id=t.id,
            title=t.title,
            project=t.project,
            status=t.status,
            status_raw=t.status_raw,
            start=t.start,
            end=t.end,
            estimate_minutes=t.estimate_minutes,
            updated=t.updated,
            rev=t.rev,
        )


class ProjectOut(BaseModel):
    key: str
    title: str
    task_count: int

    @classmethod
    def of(cls, p: Project) -> ProjectOut:
        return cls(key=p.key, title=p.title, task_count=p.task_count)


class IssueOut(BaseModel):
    path: str
    field: str
    message: str

    @classmethod
    def of(cls, i: Issue) -> IssueOut:
        return cls(path=i.path, field=i.field, message=i.message)


class VaultOut(BaseModel):
    vault_name: str
    scanned_at: dt.datetime
    stamp: str  # vault_stamp taken before the scan: a change during it shows up next check
    tasks: list[TaskOut]
    projects: list[ProjectOut]
    issues: list[IssueOut]

    @classmethod
    def of(
        cls, vault_name: str, snap: VaultSnapshot, scanned_at: dt.datetime, stamp: str
    ) -> VaultOut:
        return cls(
            vault_name=vault_name,
            scanned_at=scanned_at,
            stamp=stamp,
            tasks=[TaskOut.of(t) for t in snap.tasks],
            projects=[ProjectOut.of(p) for p in snap.projects],
            issues=[IssueOut.of(i) for i in snap.issues],
        )


# --- Dates write-back (milestone 3, step 03) -----------------------------------------------


class DatesIn(BaseModel):
    task_id: str  # vault-relative path, "/" separators
    start: dt.date | None  # None removes the line
    end: dt.date | None


class DatesOut(BaseModel):
    task_id: str
    start: dt.date | None  # the dates the note has now
    end: dt.date | None
    rev: str  # the note's revision now (also the ETag header)
    write_id: str | None  # for undo; None when nothing needed writing
    changed: bool


class RefusalOut(BaseModel):
    """`detail` of a refused write: a stable reason for code, a calm sentence for the page."""

    reason: str
    message: str


# --- Time (milestone 2, step 02) -----------------------------------------------------------


class StampOut(BaseModel):
    stamp: str


class EntryOut(BaseModel):
    id: str
    kind: EntryKind
    start: dt.datetime  # UTC
    stop: dt.datetime | None
    task_id: str | None
    task_title: str | None
    project: str | None
    note: str | None
    running: bool
    seconds: int  # time in the entry; a running one counts until now

    @classmethod
    def of(cls, e: Entry, now: dt.datetime) -> EntryOut:
        return cls(
            id=e.id,
            kind=e.kind,
            start=e.start,
            stop=e.stop,
            task_id=e.task_id,
            task_title=e.task_title,
            project=e.project,
            note=e.note,
            running=e.is_running,
            seconds=int(duration(e, now).total_seconds()),
        )


class SpentOut(BaseModel):
    tasks: int  # seconds in task entries, attached or not
    session: int  # seconds in the session timer
    by_task: dict[str, int]
    by_project: dict[str, int]


class DayOut(BaseModel):
    date: dt.date
    now: dt.datetime
    entries: list[EntryOut]  # touching this local day, oldest first; deleted left out
    running: list[EntryOut]  # every running entry, whatever day it started
    spent: SpentOut


class BackupOut(BaseModel):
    name: str  # file name only: the folder path never leaves the process
    size: int
    created: dt.datetime  # the machine's wall-clock time, as in the name


class BackupsOut(BaseModel):
    backups: list[BackupOut]  # newest first
    keep_days: int


class RangeOut(BaseModel):
    """Several local days (step 06b, History): `start` to `end`, both included."""

    start: dt.date
    end: dt.date
    now: dt.datetime
    entries: list[EntryOut]  # touching the range, oldest first; deleted left out
    spent: SpentOut  # clipped to the range
    by_day: dict[dt.date, int]  # seconds on tasks per local day, days with time only


class StartIn(BaseModel):
    kind: EntryKind = "task"
    start: AwareDatetime | None = None  # default: now
    stop: AwareDatetime | None = None  # given: a past entry added by hand
    task_id: str | None = None
    project: str | None = None
    note: str | None = None


class StopIn(BaseModel):
    at: AwareDatetime | None = None  # default: now; earlier = "stopped at…"


class AttachIn(BaseModel):
    task_id: str | None = None  # project then comes from the task
    project: str | None = None  # all empty: detach


class NoteIn(BaseModel):
    note: str | None = None


class RetimeIn(BaseModel):
    start: AwareDatetime | None = None
    stop: AwareDatetime | None = None
