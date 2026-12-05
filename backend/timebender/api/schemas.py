"""API response models. The contract the frontend mirrors in src/lib/api/types.ts.

Kept separate from vault/models.py on purpose: the core stays free of web types,
and the API can change shape without touching the reader.
"""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel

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
    tasks: list[TaskOut]
    projects: list[ProjectOut]
    issues: list[IssueOut]

    @classmethod
    def of(cls, vault_name: str, snap: VaultSnapshot, scanned_at: dt.datetime) -> VaultOut:
        return cls(
            vault_name=vault_name,
            scanned_at=scanned_at,
            tasks=[TaskOut.of(t) for t in snap.tasks],
            projects=[ProjectOut.of(p) for p in snap.projects],
            issues=[IssueOut.of(i) for i in snap.issues],
        )
