"""`spent`: time per task, project and day, worked out from entries."""

from __future__ import annotations

import datetime as dt

from timebender.store.entries import Entry
from timebender.store.spent import clip, duration, spent_by_day, spent_by_project, spent_by_task

UTC = dt.timezone.utc
H = dt.timedelta(hours=1)


def utc(hour: int, minute: int = 0, day: int = 5) -> dt.datetime:
    return dt.datetime(2026, 12, day, hour, minute, tzinfo=UTC)


def entry(
    id: str,
    start: dt.datetime,
    stop: dt.datetime | None,
    *,
    task: str | None = None,
    project: str | None = None,
    kind: str = "task",
    deleted: bool = False,
) -> Entry:
    return Entry(
        id=id,
        kind=kind,  # type: ignore[arg-type]
        start=start,
        stop=stop,
        task_id=task,
        task_title=task,
        project=project,
        note=None,
        deleted=deleted,
    )


NOW = utc(18)


def test_duration_of_stopped_running_and_deleted_entries() -> None:
    assert duration(entry("a", utc(9), utc(10, 30)), NOW) == 1.5 * H
    assert duration(entry("b", utc(16), None), NOW) == 2 * H  # running: until now
    assert duration(entry("c", utc(9), utc(10), deleted=True), NOW) == dt.timedelta(0)


def test_parallel_entries_each_count_in_full() -> None:
    entries = [
        entry("a", utc(9), utc(11), task="t1", project="p"),
        entry("b", utc(9), utc(11), task="t2", project="p"),
    ]
    assert spent_by_task(entries, NOW) == {"t1": 2 * H, "t2": 2 * H}
    assert spent_by_project(entries, NOW) == {"p": 4 * H}


def test_entries_without_task_or_project_and_session_entries_are_left_out() -> None:
    entries = [
        entry("a", utc(9), utc(10)),
        entry("s", utc(8), utc(12), kind="session"),
        entry("b", utc(9), utc(10), task="t", project="p"),
    ]
    assert spent_by_task(entries, NOW) == {"t": H}
    assert spent_by_project(entries, NOW) == {"p": H}


def test_a_project_without_a_task_still_counts_for_the_project() -> None:
    assert spent_by_project([entry("a", utc(9), utc(10), project="p")], NOW) == {"p": H}


def test_by_day_splits_at_local_midnight() -> None:
    minus3 = dt.timezone(dt.timedelta(hours=-3))
    # 22:00 → 05:00 local (01:00 → 08:00 UTC next day)
    e = entry("a", utc(1, day=6), utc(8, day=6), task="t")
    days = spent_by_day([e], NOW, minus3)
    assert days == {dt.date(2026, 12, 5): 2 * H, dt.date(2026, 12, 6): 5 * H}


def test_by_day_keeps_session_apart_from_tasks() -> None:
    entries = [
        entry("s", utc(8), utc(12), kind="session"),
        entry("a", utc(9), utc(10), task="t"),
        entry("b", utc(10), utc(11)),  # nothing attached: still time worked
    ]
    assert spent_by_day(entries, NOW, UTC) == {dt.date(2026, 12, 5): 2 * H}
    assert spent_by_day(entries, NOW, UTC, kind="session") == {dt.date(2026, 12, 5): 4 * H}


def test_by_day_counts_a_running_entry_until_now() -> None:
    days = spent_by_day([entry("a", utc(23, day=4), None)], utc(1), UTC)
    assert days == {dt.date(2026, 12, 4): H, dt.date(2026, 12, 5): H}


def test_clip_trims_entries_to_a_window_and_drops_the_rest() -> None:
    entries = [
        entry("a", utc(23, day=4), utc(1)),  # crosses into the window
        entry("b", utc(9), None),  # running: until now
        entry("c", utc(2, day=4), utc(3, day=4)),  # outside
        entry("d", utc(9), utc(10), deleted=True),
    ]
    out = clip(entries, utc(0), utc(0, day=6), NOW)
    assert [(e.id, e.start, e.stop) for e in out] == [
        ("a", utc(0), utc(1)),
        ("b", utc(9), NOW),
    ]
