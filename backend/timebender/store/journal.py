"""The write journal: every change TimeBender makes to a vault note (milestone 3, step 02).

A `writes` table in the same SQLite file as the time log, so the daily backup holds it too.
Each row keeps the note's full bytes before and after. A row is recorded *before* the note is
touched (`applied` = 0) and marked applied once the new file is in place, so a crash or a
locked file leaves a trace but never an undo for a change that didn't happen.
Rules: docs/DATA-MODEL.md, "Write-back". Diagram: docs/logic/safe-write.md
"""

from __future__ import annotations

import datetime as dt
import sqlite3
from dataclasses import dataclass
from pathlib import Path
from types import TracebackType
from typing import Literal

WriteKind = Literal["dates", "undo"]

_SCHEMA = """
CREATE TABLE IF NOT EXISTS writes (
    seq         INTEGER PRIMARY KEY AUTOINCREMENT,
    write_id    TEXT NOT NULL UNIQUE,
    path        TEXT NOT NULL,
    kind        TEXT NOT NULL,
    undoes      TEXT,
    before      BLOB NOT NULL,
    after       BLOB NOT NULL,
    recorded_at TEXT NOT NULL,
    applied     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS writes_undoes ON writes (undoes);
"""

_COLUMNS = "write_id, path, kind, undoes, before, after, recorded_at, applied"


@dataclass(frozen=True)
class JournalRow:
    write_id: str
    path: str  # vault-relative, `/` separators; never an absolute path
    kind: WriteKind
    undoes: str | None  # for an undo: the write it took back
    before: bytes
    after: bytes
    recorded_at: dt.datetime
    applied: bool


def _row(values: tuple[object, ...]) -> JournalRow:
    write_id, path, kind, undoes, before, after, recorded_at, applied = values
    return JournalRow(
        write_id=str(write_id),
        path=str(path),
        kind="undo" if kind == "undo" else "dates",
        undoes=str(undoes) if undoes is not None else None,
        before=bytes(before),  # type: ignore[call-overload]
        after=bytes(after),  # type: ignore[call-overload]
        recorded_at=dt.datetime.fromisoformat(str(recorded_at)),
        applied=bool(applied),
    )


class WriteJournal:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._con = sqlite3.connect(path, isolation_level=None)
        self._con.execute("PRAGMA journal_mode=WAL")
        self._con.executescript(_SCHEMA)

    def __enter__(self) -> WriteJournal:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        self.close()

    def close(self) -> None:
        self._con.close()

    def begin(
        self,
        write_id: str,
        path: str,
        kind: WriteKind,
        before: bytes,
        after: bytes,
        *,
        now: dt.datetime,
        undoes: str | None = None,
    ) -> None:
        """Record a write about to happen (not applied yet)."""
        self._con.execute(
            "INSERT INTO writes (write_id, path, kind, undoes, before, after, recorded_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (write_id, path, kind, undoes, before, after, now.isoformat()),
        )

    def mark_applied(self, write_id: str) -> None:
        self._con.execute("UPDATE writes SET applied = 1 WHERE write_id = ?", (write_id,))

    def get(self, write_id: str) -> JournalRow | None:
        found = self._con.execute(
            f"SELECT {_COLUMNS} FROM writes WHERE write_id = ?", (write_id,)
        ).fetchone()
        return _row(found) if found else None

    def undone_by(self, write_id: str) -> str | None:
        """The applied undo that took this write back, if any."""
        found = self._con.execute(
            "SELECT write_id FROM writes WHERE undoes = ? AND applied = 1", (write_id,)
        ).fetchone()
        return str(found[0]) if found else None

    def recent(self, limit: int = 50) -> list[JournalRow]:
        rows = self._con.execute(
            f"SELECT {_COLUMNS} FROM writes ORDER BY seq DESC LIMIT ?", (limit,)
        ).fetchall()
        return [_row(r) for r in rows]
