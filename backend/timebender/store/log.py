"""The time log on disk: one SQLite file, one append-only `events` table (decisions 16, 20).

Every append replays the log, checks the new event with `entries.apply` and writes it in
the same transaction, so a refused event is never stored and two writers can't interleave.
Rows are never updated or deleted. Diagram: docs/logic/time-log.md
"""

from __future__ import annotations

import datetime as dt
import json
import sqlite3
import uuid
from pathlib import Path
from types import TracebackType
from typing import Any

from timebender.store.entries import Entry, Event, EventKind, LogError, apply, instant, replay

SCHEMA_VERSION = 1

_SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (
    seq         INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id    TEXT NOT NULL,
    kind        TEXT NOT NULL,
    data        TEXT NOT NULL,
    recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_entry ON events (entry_id);
"""


def new_entry_id() -> str:
    return str(uuid.uuid4())


class TimeLog:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        # autocommit mode: transactions are explicit (BEGIN IMMEDIATE in append)
        self._con = sqlite3.connect(path, isolation_level=None)
        self._con.execute("PRAGMA journal_mode=WAL")
        self._con.executescript(_SCHEMA)
        row = self._con.execute("SELECT value FROM meta WHERE key = 'schema'").fetchone()
        if row is None:
            self._con.execute(
                "INSERT INTO meta (key, value) VALUES ('schema', ?)", (str(SCHEMA_VERSION),)
            )
        elif int(row[0]) > SCHEMA_VERSION:
            self._con.close()
            raise LogError(
                f"time log schema {row[0]} is newer than this TimeBender ({SCHEMA_VERSION})"
            )

    def __enter__(self) -> TimeLog:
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

    def events(self) -> list[Event]:
        rows = self._con.execute(
            "SELECT seq, entry_id, kind, data, recorded_at FROM events ORDER BY seq"
        ).fetchall()
        return [
            Event(
                entry_id=entry_id,
                kind=kind,
                data=json.loads(data),
                seq=seq,
                recorded_at=dt.datetime.fromisoformat(recorded_at),
            )
            for seq, entry_id, kind, data, recorded_at in rows
        ]

    def entries(self) -> dict[str, Entry]:
        return replay(self.events())

    def append(
        self, entry_id: str, kind: EventKind, data: dict[str, Any], *, now: dt.datetime
    ) -> Event:
        """Check the event against the log and write it; raises LogError if refused."""
        recorded_at = instant(now.isoformat(), "recorded_at")
        event = Event(entry_id=entry_id, kind=kind, data=data, recorded_at=recorded_at)
        self._con.execute("BEGIN IMMEDIATE")
        try:
            apply(self.entries(), event)
            cur = self._con.execute(
                "INSERT INTO events (entry_id, kind, data, recorded_at) VALUES (?, ?, ?, ?)",
                (entry_id, kind, json.dumps(data, ensure_ascii=False), recorded_at.isoformat()),
            )
        except BaseException:
            self._con.execute("ROLLBACK")
            raise
        self._con.execute("COMMIT")
        seq = cur.lastrowid
        assert seq is not None
        return Event(entry_id=entry_id, kind=kind, data=data, seq=seq, recorded_at=recorded_at)
