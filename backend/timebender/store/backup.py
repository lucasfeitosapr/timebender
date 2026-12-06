"""Time log backups (milestone 2, step 08; Lucas, 6 dec: daily + a button, in the data folder).

A backup is a full copy of the SQLite file made with SQLite's own backup API (safe while the
server has the log open), named by the wall-clock time it was made:
`timebender-2026-12-06-093005.db`. Once a day, the first time the log is used, a copy is
made; the newest 14 days with a copy are kept, every copy of those days. Only files with
that name pattern are ever listed or removed. Diagram: docs/logic/backup-export.md
"""

from __future__ import annotations

import datetime as dt
import re
import sqlite3
from dataclasses import dataclass
from pathlib import Path

KEEP_DAYS = 14
_NAME = re.compile(r"^timebender-(\d{4}-\d{2}-\d{2}-\d{6})(?:-(\d+))?\.db$")


class BackupError(ValueError):
    """Nothing to back up, or the copy failed."""


@dataclass(frozen=True)
class Backup:
    name: str
    size: int
    created: dt.datetime  # wall-clock time of the machine, as in the name


def _created(name: str) -> dt.datetime | None:
    m = _NAME.match(name)
    return dt.datetime.strptime(m.group(1), "%Y-%m-%d-%H%M%S") if m else None


def list_backups(folder: Path) -> list[Backup]:
    """Backups in the folder, newest first; other files are left out."""
    if not folder.is_dir():
        return []
    out: list[tuple[dt.datetime, int, Backup]] = []
    for path in folder.iterdir():
        created = _created(path.name)
        if created is None or not path.is_file():
            continue
        m = _NAME.match(path.name)
        n = int(m.group(2)) if m and m.group(2) else 1
        out.append((created, n, Backup(path.name, path.stat().st_size, created)))
    return [b for _, _, b in sorted(out, key=lambda t: (t[0], t[1]), reverse=True)]


def backup_now(db: Path, folder: Path, now: dt.datetime) -> Backup:
    """Copy the log into the folder now."""
    if not db.is_file():
        raise BackupError("nothing to back up yet: no time recorded")
    folder.mkdir(parents=True, exist_ok=True)
    stem = f"timebender-{now:%Y-%m-%d-%H%M%S}"
    target = folder / f"{stem}.db"
    n = 1
    while target.exists():
        n += 1
        target = folder / f"{stem}-{n}.db"
    try:
        src = sqlite3.connect(db)
        try:
            dst = sqlite3.connect(target)
            try:
                src.backup(dst)
            finally:
                dst.close()
        finally:
            src.close()
    except sqlite3.Error as err:
        target.unlink(missing_ok=True)
        raise BackupError(f"the copy failed: {err}") from err
    return Backup(target.name, target.stat().st_size, now.replace(tzinfo=None))


def prune(folder: Path, keep_days: int = KEEP_DAYS) -> list[str]:
    """Remove backups older than the newest `keep_days` days that have one; returns names."""
    backups = list_backups(folder)
    days = sorted({b.created.date() for b in backups}, reverse=True)[:keep_days]
    removed = [b.name for b in backups if b.created.date() not in days]
    for name in removed:
        (folder / name).unlink(missing_ok=True)
    return removed


def daily_backup(
    db: Path, folder: Path, now: dt.datetime, keep_days: int = KEEP_DAYS
) -> Backup | None:
    """The day's backup, if none was made today yet (and there is a log to copy)."""
    if not db.is_file():
        return None
    today = now.replace(tzinfo=None).date()
    if any(b.created.date() == today for b in list_backups(folder)):
        return None
    made = backup_now(db, folder, now)
    prune(folder, keep_days)
    return made
