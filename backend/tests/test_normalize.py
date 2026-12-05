import datetime as dt

import pytest

from timebender.vault.normalize import (
    normalize_status,
    parse_date,
    parse_estimate_minutes,
    pick_raw_status,
)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Backlog", "todo"),
        ("idea", "todo"),
        ("ready", "todo"),
        ("TODO", "todo"),
        ("In Progress", "in-progress"),
        ("in-progress", "in-progress"),
        ("in-taiga", "in-progress"),
        ("blocked", "blocked"),
        ("Done", "done"),
        ("Waiting on parts", "other"),
        (None, "other"),
    ],
)
def test_normalize_status(raw: str | None, expected: str) -> None:
    assert normalize_status(raw) == expected


def test_pick_raw_status_order_status_then_state_then_tag() -> None:
    assert pick_raw_status({"status": "done", "state": "Backlog"}) == "done"
    assert pick_raw_status({"state": "Backlog", "tags": ["status/done"]}) == "Backlog"
    assert pick_raw_status({"tags": ["type/card", "status/in-progress"]}) == "in-progress"
    assert pick_raw_status({"tags": "status/todo"}) == "todo"
    assert pick_raw_status({}) is None


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (dt.date(2026, 12, 1), dt.date(2026, 12, 1)),
        ("2026-12-01", dt.date(2026, 12, 1)),
        (None, None),
    ],
)
def test_parse_date(raw: object, expected: dt.date | None) -> None:
    assert parse_date(raw) == expected


def test_parse_date_rejects_garbage() -> None:
    with pytest.raises(ValueError):
        parse_date("next week")


@pytest.mark.parametrize(
    ("raw", "expected"),
    [("3h", 180), ("90m", 90), ("1h30m", 90), ("1.5h", 90), (" 2H ", 120), (None, None)],
)
def test_parse_estimate(raw: str | None, expected: int | None) -> None:
    assert parse_estimate_minutes(raw) == expected


@pytest.mark.parametrize("raw", ["soon", "3", "h", "", 5])
def test_parse_estimate_rejects_unclear_values(raw: object) -> None:
    with pytest.raises(ValueError):
        parse_estimate_minutes(raw)
