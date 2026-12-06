"""Write a card's dates to its note, safely (milestone 3, step 02). The only vault writer.

Rules: docs/DATA-MODEL.md, "Write-back". Diagram: docs/logic/safe-write.md.

1. The note is named by its vault-relative path and must be a card the scan would read.
2. The caller names the revision it read (a hash of the bytes); a different one is refused.
3. `set_dates` (pure) makes the new text; nothing to change means nothing is written.
4. The journal records before/after first; then a temp file next to the note, a last
   check that the note is still what we read, and `os.replace` over it (retried briefly when
   another program holds the file); then the note is read back.
Works on bytes throughout, so line endings are never translated.
"""

from __future__ import annotations

import datetime as dt
import os
import re
import time
import uuid
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Literal

from timebender.store.journal import WriteJournal, WriteKind
from timebender.vault.edit import DateEditError, set_dates
from timebender.vault.frontmatter import FrontmatterError, split_frontmatter
from timebender.vault.rev import note_rev
from timebender.vault.scan import IGNORED_DIRS

__all__ = ["WriteError", "WriteResult", "note_rev", "read_card", "undo_write", "write_dates"]

RETRIES = 4  # attempts at os.replace while the note is locked
RETRY_DELAY_S = 0.15

Reason = Literal[
    "not-allowed",
    "not-found",
    "not-a-card",
    "unreadable",
    "changed",
    "busy",
    "verify-failed",
    "already-undone",
]

_MESSAGES: dict[Reason, str] = {
    "not-allowed": "TimeBender only changes cards inside the vault.",
    "not-found": "That note isn't there anymore; the vault will reload.",
    "not-a-card": "That note isn't a card, so its dates aren't changed here.",
    "unreadable": "That note can't be read as text, so it was left as it is.",
    "changed": "This note changed in the meantime, so it was left as it is; the vault will reload.",
    "busy": "Another program is holding this note right now. Try again in a moment.",
    "verify-failed": "The note didn't read back as expected; the journal has both versions.",
    "already-undone": "That change was already undone.",
}

_DRIVE = re.compile(r"^[A-Za-z]:")


class WriteError(Exception):
    """A write was refused or could not happen; the note is as it was (except verify-failed)."""

    def __init__(self, reason: Reason) -> None:
        self.reason: Reason = reason
        self.message = _MESSAGES[reason]
        super().__init__(f"{reason}: {self.message}")


@dataclass(frozen=True)
class WriteResult:
    write_id: str | None  # None when nothing needed writing
    rev: str  # the note's revision now
    changed: bool


def _card_path(vault: Path, rel: str) -> Path:
    """The note at `rel`, only if the scan would read it there."""
    if not rel or "\\" in rel or _DRIVE.match(rel):
        raise WriteError("not-allowed")
    pure = PurePosixPath(rel)
    folders = pure.parts[:-1]
    if (
        pure.is_absolute()
        or pure.suffix != ".md"
        or any(p in ("", ".", "..") for p in pure.parts)
        or any(p.startswith(".") or p in IGNORED_DIRS for p in folders)
    ):
        raise WriteError("not-allowed")
    root = vault.resolve()
    path = root.joinpath(*pure.parts)
    try:
        path.resolve().relative_to(root)
    except ValueError:
        raise WriteError("not-allowed") from None
    if not path.is_file():
        raise WriteError("not-found")
    return path


def _read(path: Path) -> bytes:
    try:
        return path.read_bytes()
    except FileNotFoundError:
        raise WriteError("not-found") from None
    except OSError:
        raise WriteError("busy") from None


def read_card(vault: Path, rel: str) -> tuple[bytes, str]:
    """A card's bytes and revision, as a write will see them."""
    data = _read(_card_path(vault, rel))
    return data, note_rev(data)


def _write_temp(path: Path, data: bytes) -> Path:
    tmp = path.with_name(f".{path.name}.{uuid.uuid4().hex[:8]}.timebender-tmp")
    try:
        with open(tmp, "xb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
    except BaseException:
        tmp.unlink(missing_ok=True)
        raise
    return tmp


def _swap(
    journal: WriteJournal,
    path: Path,
    rel: str,
    current: bytes,
    new: bytes,
    kind: WriteKind,
    *,
    now: dt.datetime,
    undoes: str | None = None,
) -> WriteResult:
    write_id = str(uuid.uuid4())
    journal.begin(write_id, rel, kind, current, new, now=now, undoes=undoes)
    tmp = _write_temp(path, new)
    try:
        if _read(path) != current:  # saved by someone else since we read it
            raise WriteError("changed")
        for attempt in range(RETRIES):
            try:
                os.replace(tmp, path)
                break
            except PermissionError:
                if attempt == RETRIES - 1:
                    raise WriteError("busy") from None
                time.sleep(RETRY_DELAY_S)
    finally:
        tmp.unlink(missing_ok=True)  # gone after a replace; removed on any refusal
    journal.mark_applied(write_id)
    after = _read(path)
    if after != new:
        raise WriteError("verify-failed")
    return WriteResult(write_id=write_id, rev=note_rev(after), changed=True)


def write_dates(
    vault: Path,
    journal: WriteJournal,
    rel: str,
    if_match: str,
    start: dt.date | None,
    end: dt.date | None,
    *,
    now: dt.datetime,
) -> WriteResult:
    """Set (a date) or remove (None) a card's start and end. Raises WriteError / DateEditError."""
    path = _card_path(vault, rel)
    current = _read(path)
    try:
        text = current.decode("utf-8")
    except UnicodeDecodeError:
        raise WriteError("unreadable") from None
    try:
        meta, _ = split_frontmatter(text.removeprefix("﻿"))
    except FrontmatterError as err:
        raise DateEditError("bad-frontmatter") from err
    if meta.get("type") != "card":
        raise WriteError("not-a-card")  # lasting reasons first, "changed" (reload) after
    if note_rev(current) != if_match:
        raise WriteError("changed")
    new_text = set_dates(text, start, end)
    if new_text == text:
        return WriteResult(write_id=None, rev=if_match, changed=False)
    return _swap(journal, path, rel, current, new_text.encode("utf-8"), "dates", now=now)


def undo_write(
    vault: Path, journal: WriteJournal, write_id: str, *, now: dt.datetime
) -> WriteResult:
    """Put back the bytes from before a dates write, if the note is still what it wrote."""
    row = journal.get(write_id)
    if row is None or not row.applied or row.kind != "dates":
        raise WriteError("not-found")
    if journal.undone_by(write_id):
        raise WriteError("already-undone")
    path = _card_path(vault, row.path)
    current = _read(path)
    if current != row.after:
        raise WriteError("changed")
    return _swap(journal, path, row.path, current, row.before, "undo", now=now, undoes=write_id)
