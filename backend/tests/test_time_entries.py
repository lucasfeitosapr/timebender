"""Events → entries: the rules of the time log (DATA-MODEL "Time entries")."""

from __future__ import annotations

import datetime as dt
from typing import Any

import pytest

from timebender.store.entries import Event, EventKind, LogError, apply, replay, running


def at(hour: int, minute: int = 0, day: int = 5) -> str:
    return dt.datetime(2026, 12, day, hour, minute, tzinfo=dt.timezone.utc).isoformat()


def ev(entry_id: str, event: EventKind, /, **data: Any) -> Event:
    return Event(entry_id=entry_id, kind=event, data=data)


def utc(hour: int, minute: int = 0, day: int = 5) -> dt.datetime:
    return dt.datetime(2026, 12, day, hour, minute, tzinfo=dt.timezone.utc)


class TestStart:
    def test_a_timer_can_start_with_nothing_attached(self) -> None:
        e = replay([ev("a", "started", start=at(9))])["a"]
        assert e.kind == "task" and e.start == utc(9) and e.stop is None
        assert (e.task_id, e.task_title, e.project, e.note) == (None, None, None, None)

    def test_a_timer_can_start_on_a_task_with_a_note(self) -> None:
        e = replay(
            [
                ev(
                    "a",
                    "started",
                    start=at(9),
                    task_id="cards/x.md",
                    task_title="X",
                    project="p",
                    note="spec call",
                )
            ]
        )["a"]
        assert (e.task_id, e.task_title, e.project, e.note) == ("cards/x.md", "X", "p", "spec call")

    def test_several_timers_run_at_once(self) -> None:
        entries = replay([ev("a", "started", start=at(9)), ev("b", "started", start=at(9, 5))])
        assert [e.id for e in running(entries)] == ["a", "b"]

    def test_only_one_session_timer_runs_at_a_time(self) -> None:
        events = [ev("s1", "started", start=at(8), kind="session")]
        with pytest.raises(LogError, match="session"):
            replay([*events, ev("s2", "started", start=at(9), kind="session")])
        stopped = [*events, ev("s1", "stopped", stop=at(8, 30))]
        assert replay([*stopped, ev("s2", "started", start=at(9), kind="session")])["s2"]

    def test_an_entry_id_starts_only_once(self) -> None:
        with pytest.raises(LogError):
            replay([ev("a", "started", start=at(9)), ev("a", "started", start=at(10))])

    def test_times_must_carry_a_timezone(self) -> None:
        with pytest.raises(LogError, match="timezone"):
            replay([ev("a", "started", start="2026-12-05T09:00:00")])

    def test_times_are_kept_in_utc(self) -> None:
        e = replay([ev("a", "started", start="2026-12-05T06:00:00-03:00")])["a"]
        assert e.start == utc(9)


class TestStop:
    def test_stop_ends_a_running_entry(self) -> None:
        e = replay([ev("a", "started", start=at(9)), ev("a", "stopped", stop=at(10))])["a"]
        assert e.stop == utc(10)

    def test_stop_before_start_is_refused(self) -> None:
        with pytest.raises(LogError):
            replay([ev("a", "started", start=at(9)), ev("a", "stopped", stop=at(8))])

    def test_a_stopped_entry_cannot_stop_again(self) -> None:
        events = [ev("a", "started", start=at(9)), ev("a", "stopped", stop=at(10))]
        with pytest.raises(LogError):
            replay([*events, ev("a", "stopped", stop=at(11))])

    def test_unknown_entry_is_refused(self) -> None:
        with pytest.raises(LogError):
            replay([ev("nope", "stopped", stop=at(10))])

    def test_a_past_entry_is_started_and_stopped_together(self) -> None:
        e = replay([ev("a", "started", start=at(10)), ev("a", "stopped", stop=at(11, 30))])["a"]
        assert e.stop is not None and e.stop - e.start == dt.timedelta(minutes=90)


class TestChangesAfterwards:
    def test_attach_a_task_later_and_detach_it(self) -> None:
        base = [ev("a", "started", start=at(9))]
        attached = [*base, ev("a", "attached", task_id="t.md", task_title="T", project="p")]
        assert replay(attached)["a"].task_id == "t.md"
        detached = [*attached, ev("a", "attached", task_id=None, task_title=None, project=None)]
        assert replay(detached)["a"].project is None

    def test_attach_only_a_project(self) -> None:
        e = replay([ev("a", "started", start=at(9)), ev("a", "attached", project="p")])["a"]
        assert (e.task_id, e.project) == (None, "p")

    def test_session_timer_takes_no_task(self) -> None:
        with pytest.raises(LogError, match="session"):
            replay(
                [ev("s", "started", start=at(9), kind="session"), ev("s", "attached", project="p")]
            )

    def test_note_can_be_set_and_cleared(self) -> None:
        events = [ev("a", "started", start=at(9)), ev("a", "noted", note="call")]
        assert replay(events)["a"].note == "call"
        assert replay([*events, ev("a", "noted", note=None)])["a"].note is None

    def test_retime_fixes_start_and_stop(self) -> None:
        events = [ev("a", "started", start=at(9)), ev("a", "stopped", stop=at(23))]
        e = replay([*events, ev("a", "retimed", start=at(9, 30), stop=at(12))])["a"]
        assert (e.start, e.stop) == (utc(9, 30), utc(12))

    def test_retime_start_of_a_running_entry(self) -> None:
        e = replay([ev("a", "started", start=at(9)), ev("a", "retimed", start=at(8))])["a"]
        assert e.start == utc(8) and e.stop is None

    def test_retime_cannot_stop_a_running_entry(self) -> None:
        with pytest.raises(LogError, match="stopped"):
            replay([ev("a", "started", start=at(9)), ev("a", "retimed", stop=at(10))])

    def test_retime_cannot_put_stop_before_start(self) -> None:
        events = [ev("a", "started", start=at(9)), ev("a", "stopped", stop=at(10))]
        with pytest.raises(LogError):
            replay([*events, ev("a", "retimed", start=at(11))])

    def test_retime_needs_a_time(self) -> None:
        with pytest.raises(LogError):
            replay([ev("a", "started", start=at(9)), ev("a", "retimed")])


class TestDeleteAndUndo:
    def test_delete_hides_and_restore_brings_it_back(self) -> None:
        events = [ev("a", "started", start=at(9)), ev("a", "deleted")]
        assert replay(events)["a"].deleted
        assert running(replay(events)) == []
        assert not replay([*events, ev("a", "restored")])["a"].deleted

    def test_a_deleted_entry_cannot_change(self) -> None:
        events = [ev("a", "started", start=at(9)), ev("a", "deleted")]
        for kind, data in (("stopped", {"stop": at(10)}), ("noted", {"note": "x"})):
            with pytest.raises(LogError, match="deleted"):
                replay([*events, Event(entry_id="a", kind=kind, data=data)])  # type: ignore[arg-type]

    def test_restore_only_what_was_deleted(self) -> None:
        with pytest.raises(LogError):
            replay([ev("a", "started", start=at(9)), ev("a", "restored")])

    def test_restoring_a_second_running_session_is_refused(self) -> None:
        events = [
            ev("s1", "started", start=at(8), kind="session"),
            ev("s1", "deleted"),
            ev("s2", "started", start=at(9), kind="session"),
        ]
        with pytest.raises(LogError, match="session"):
            replay([*events, ev("s1", "restored")])


def test_apply_never_changes_its_input() -> None:
    before = replay([ev("a", "started", start=at(9))])
    after = apply(before, ev("a", "stopped", stop=at(10)))
    assert before["a"].stop is None and after["a"].stop == utc(10)


def test_unknown_event_kind_is_refused() -> None:
    with pytest.raises(LogError):
        replay([Event(entry_id="a", kind="paused", data={})])  # type: ignore[arg-type]
