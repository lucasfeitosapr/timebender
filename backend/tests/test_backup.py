"""Time log backups (milestone 2, step 08): a full copy, once a day, the last 14 days kept."""

from __future__ import annotations

import datetime as dt
from pathlib import Path

import pytest

from timebender.store.backup import (
    BackupError,
    backup_now,
    daily_backup,
    list_backups,
    prune,
)
from timebender.store.log import TimeLog

UTC = dt.timezone.utc
NOW = dt.datetime(2026, 12, 6, 9, 30, 5, tzinfo=UTC)
START = "2026-12-05T09:00:00+00:00"


@pytest.fixture
def db(tmp_path: Path) -> Path:
    path = tmp_path / "data" / "timebender.db"
    with TimeLog(path) as log:
        log.append("a", "started", {"start": START, "note": "x"}, now=NOW)
    return path


def test_a_backup_is_a_full_readable_copy(db: Path, tmp_path: Path) -> None:
    folder = tmp_path / "data" / "backups"
    b = backup_now(db, folder, NOW)
    assert b.name == "timebender-2026-12-06-093005.db"
    assert b.size > 0 and b.created == NOW.replace(tzinfo=None)  # wall clock, as named
    with TimeLog(folder / b.name) as copy:
        assert copy.entries()["a"].note == "x"


def test_two_backups_in_the_same_second_get_different_names(db: Path, tmp_path: Path) -> None:
    folder = tmp_path / "b"
    first = backup_now(db, folder, NOW)
    second = backup_now(db, folder, NOW)
    assert first.name != second.name
    assert len(list_backups(folder)) == 2


def test_nothing_to_back_up_before_the_first_entry(tmp_path: Path) -> None:
    with pytest.raises(BackupError):
        backup_now(tmp_path / "missing.db", tmp_path / "b", NOW)
    assert daily_backup(tmp_path / "missing.db", tmp_path / "b", NOW) is None
    assert not (tmp_path / "b").exists()


def test_list_is_newest_first_and_ignores_other_files(db: Path, tmp_path: Path) -> None:
    folder = tmp_path / "b"
    backup_now(db, folder, NOW - dt.timedelta(days=1))
    backup_now(db, folder, NOW)
    (folder / "notes.txt").write_text("x")
    (folder / "timebender-garbage.db").write_text("x")
    assert [b.name for b in list_backups(folder)] == [
        "timebender-2026-12-06-093005.db",
        "timebender-2026-12-05-093005.db",
    ]
    assert list_backups(tmp_path / "nothing-here") == []


def test_daily_backup_once_per_day(db: Path, tmp_path: Path) -> None:
    folder = tmp_path / "b"
    assert daily_backup(db, folder, NOW) is not None
    assert daily_backup(db, folder, NOW + dt.timedelta(hours=5)) is None
    assert daily_backup(db, folder, NOW + dt.timedelta(days=1)) is not None
    assert len(list_backups(folder)) == 2


def test_prune_keeps_the_newest_days_and_every_copy_of_them(db: Path, tmp_path: Path) -> None:
    folder = tmp_path / "b"
    for day in range(20):
        backup_now(db, folder, NOW - dt.timedelta(days=day))
    backup_now(db, folder, NOW + dt.timedelta(minutes=1))  # a second copy today ("Back up now")
    (folder / "notes.txt").write_text("keep me")
    removed = prune(folder, keep_days=14)
    assert len(removed) == 6
    kept = list_backups(folder)
    assert len(kept) == 15
    assert {b.created.date() for b in kept} == {
        (NOW - dt.timedelta(days=d)).date() for d in range(14)
    }
    assert (folder / "notes.txt").exists()


def test_daily_backup_prunes(db: Path, tmp_path: Path) -> None:
    folder = tmp_path / "b"
    for day in range(1, 16):
        backup_now(db, folder, NOW - dt.timedelta(days=day))
    daily_backup(db, folder, NOW, keep_days=14)
    assert len(list_backups(folder)) == 14
