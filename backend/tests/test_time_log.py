"""The SQLite time log: append-only, checked before writing, survives a reopen."""

from __future__ import annotations

import datetime as dt
import sqlite3
from pathlib import Path

import pytest

from timebender.store.entries import LogError
from timebender.store.log import SCHEMA_VERSION, TimeLog, new_entry_id

NOW = dt.datetime(2026, 12, 5, 20, 0, tzinfo=dt.timezone.utc)
START = "2026-12-05T09:00:00+00:00"


def test_creates_its_folder_and_file(tmp_path: Path) -> None:
    path = tmp_path / "data" / "timebender.db"
    with TimeLog(path):
        pass
    assert path.is_file()


def test_events_and_entries_survive_a_reopen(tmp_path: Path) -> None:
    path = tmp_path / "t.db"
    with TimeLog(path) as log:
        log.append("a", "started", {"start": START, "note": "x"}, now=NOW)
        log.append("a", "stopped", {"stop": "2026-12-05T10:00:00+00:00"}, now=NOW)
    with TimeLog(path) as log:
        events = log.events()
        assert [(e.seq, e.kind) for e in events] == [(1, "started"), (2, "stopped")]
        assert events[0].recorded_at == NOW
        entry = log.entries()["a"]
        assert entry.note == "x" and entry.stop is not None


def test_a_refused_event_is_not_written(tmp_path: Path) -> None:
    with TimeLog(tmp_path / "t.db") as log:
        log.append("a", "started", {"start": START}, now=NOW)
        with pytest.raises(LogError):
            log.append("a", "stopped", {"stop": "2026-12-05T08:00:00+00:00"}, now=NOW)
        assert len(log.events()) == 1


def test_recorded_at_needs_a_timezone(tmp_path: Path) -> None:
    with TimeLog(tmp_path / "t.db") as log, pytest.raises(LogError):
        log.append("a", "started", {"start": START}, now=dt.datetime(2026, 12, 5, 20))


def test_a_newer_schema_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "t.db"
    with TimeLog(path):
        pass
    con = sqlite3.connect(path)
    con.execute("UPDATE meta SET value = ? WHERE key = 'schema'", (str(SCHEMA_VERSION + 1),))
    con.commit()
    con.close()
    with pytest.raises(LogError, match="newer"):
        TimeLog(path)


def test_entry_ids_are_unique() -> None:
    assert len({new_entry_id() for _ in range(100)}) == 100
