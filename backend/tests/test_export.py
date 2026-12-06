"""CSV export (milestone 2, step 08): one row per entry, local times, Excel-safe."""

from __future__ import annotations

import csv
import datetime as dt
import io

from timebender.store.entries import Entry
from timebender.store.export import COLUMNS, entries_csv

UTC = dt.timezone.utc
BRT = dt.timezone(dt.timedelta(hours=-3))
NOW = dt.datetime(2026, 12, 6, 15, 0, tzinfo=UTC)


def entry(**kw: object) -> Entry:
    base: dict[str, object] = {
        "id": "e",
        "kind": "task",
        "start": dt.datetime(2026, 12, 5, 12, 0, tzinfo=UTC),
        "stop": dt.datetime(2026, 12, 5, 13, 30, tzinfo=UTC),
        "task_id": None,
        "task_title": None,
        "project": None,
        "note": None,
    }
    base.update(kw)
    return Entry(**base)  # type: ignore[arg-type]


def rows(text: str) -> list[dict[str, str]]:
    assert text.startswith("﻿")  # BOM: Excel opens it as UTF-8
    return list(csv.DictReader(io.StringIO(text[1:])))


def test_header_and_one_row_in_local_time() -> None:
    text = entries_csv(
        [entry(task_id="cards/a.md", task_title="Plant tomatoes", project="garden", note="ação")],
        NOW,
        BRT,
    )
    assert text[1:].splitlines()[0] == ",".join(COLUMNS)
    assert rows(text) == [
        {
            "date": "2026-12-05",
            "start": "2026-12-05 09:00",
            "stop": "2026-12-05 10:30",
            "minutes": "90",
            "kind": "task",
            "project": "garden",
            "task": "Plant tomatoes",
            "task_id": "cards/a.md",
            "note": "ação",
        }
    ]


def test_oldest_first_running_and_deleted() -> None:
    text = entries_csv(
        [
            entry(id="late", start=dt.datetime(2026, 12, 6, 14, 0, tzinfo=UTC), stop=None),
            entry(id="early", kind="session"),
            entry(id="gone", deleted=True),
        ],
        NOW,
        UTC,
    )
    out = rows(text)
    assert [r["kind"] for r in out] == ["session", "task"]
    assert out[1]["stop"] == "" and out[1]["minutes"] == "60"


def test_cells_that_look_like_formulas_are_quoted() -> None:
    out = rows(entries_csv([entry(id="a", note="=SUM(A1)"), entry(id="b", note="-fix")], NOW, UTC))
    assert [r["note"] for r in out] == ["'=SUM(A1)", "'-fix"]
