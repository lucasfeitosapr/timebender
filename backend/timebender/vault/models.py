"""Immutable value objects produced by the vault reader."""

from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from typing import Literal

Status = Literal["todo", "in-progress", "blocked", "done", "other"]


@dataclass(frozen=True)
class Task:
    id: str  # path relative to the vault root, "/" separators
    title: str
    project: str | None
    status: Status
    status_raw: str | None
    start: dt.date | None
    end: dt.date | None  # inclusive
    estimate_minutes: int | None
    updated: dt.date | None
    rev: str  # SHA-256 of the note's bytes (milestone 3): a write names the revision it read


@dataclass(frozen=True)
class Project:
    key: str
    title: str
    task_count: int


@dataclass(frozen=True)
class Issue:
    """Something in a note that could not be read. Reported, never fatal."""

    path: str
    field: str
    message: str


@dataclass(frozen=True)
class VaultSnapshot:
    tasks: tuple[Task, ...]
    projects: tuple[Project, ...]
    issues: tuple[Issue, ...]
