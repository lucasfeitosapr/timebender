"""set_dates: change only the top-level start:/end: lines of a note (milestone 3, step 01).

Rules: docs/DATA-MODEL.md, "Write-back". Every other byte of the note must survive.
"""

import datetime as dt

import pytest

from timebender.vault.edit import DateEditError, set_dates

D1 = dt.date(2026, 12, 8)
D2 = dt.date(2026, 12, 12)

CARD = (
    "---\n"
    "type: card\n"
    "project: website\n"
    "state: ready\n"
    "updated: 2026-12-04\n"
    "tags: [type/card, project/website, status/todo]\n"
    "---\n"
    "# New about page\n"
    "\n"
    "Body text with start: 2020-01-01 that is not frontmatter.\n"
)


def reason(text: str, start: dt.date | None, end: dt.date | None) -> str:
    with pytest.raises(DateEditError) as err:
        set_dates(text, start, end)
    return err.value.reason


# --- adding ---------------------------------------------------------------------------


def test_adds_both_dates_at_the_end_of_the_block() -> None:
    out = set_dates(CARD, D1, D2)
    assert out == CARD.replace(
        "status/todo]\n---\n", "status/todo]\nstart: 2026-12-08\nend: 2026-12-12\n---\n"
    )


def test_adds_only_start() -> None:
    out = set_dates(CARD, D1, None)
    assert out == CARD.replace("status/todo]\n---\n", "status/todo]\nstart: 2026-12-08\n---\n")


def test_adds_end_right_after_an_existing_start() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-12-08\n")
    out = set_dates(note, D1, D2)
    assert out == note.replace("start: 2026-12-08\n", "start: 2026-12-08\nend: 2026-12-12\n")


def test_adds_start_right_before_an_existing_end() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nend: 2026-12-12\n")
    out = set_dates(note, D1, D2)
    assert out == note.replace("end: 2026-12-12\n", "start: 2026-12-08\nend: 2026-12-12\n")


# --- changing ---------------------------------------------------------------------------


def test_replaces_values_in_place() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-11-01\nend: 2026-11-03\n")
    out = set_dates(note, D1, D2)
    assert out == note.replace("2026-11-01", "2026-12-08").replace("2026-11-03", "2026-12-12")


@pytest.mark.parametrize("quote", ['"', "'"])
def test_keeps_the_quoting_style(quote: str) -> None:
    note = CARD.replace("state: ready\n", f"state: ready\nstart: {quote}2026-11-01{quote}\n")
    out = set_dates(note, D1, None)
    assert f"start: {quote}2026-12-08{quote}\n" in out


def test_keeps_a_trailing_comment_and_spacing() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart:   2026-11-01   # first try\n")
    out = set_dates(note, D1, None)
    assert "start:   2026-12-08   # first try\n" in out


def test_fills_an_empty_value() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart:\n")
    out = set_dates(note, D1, None)
    assert out == note.replace("start:\n", "start: 2026-12-08\n")


# --- removing ---------------------------------------------------------------------------


def test_removes_lines_when_cleared() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-11-01\nend: 2026-11-03\n")
    assert set_dates(note, None, None) == CARD


def test_removes_only_end() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-11-01\nend: 2026-11-03\n")
    assert set_dates(note, dt.date(2026, 11, 1), None) == note.replace("end: 2026-11-03\n", "")


def test_nothing_to_do_returns_the_same_text() -> None:
    assert set_dates(CARD, None, None) == CARD
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-12-08\n")
    assert set_dates(note, D1, None) == note


# --- every other byte -------------------------------------------------------------------


def test_crlf_note_stays_crlf() -> None:
    note = CARD.replace("\n", "\r\n")
    out = set_dates(note, D1, D2)
    assert out == note.replace(
        "status/todo]\r\n---\r\n",
        "status/todo]\r\nstart: 2026-12-08\r\nend: 2026-12-12\r\n---\r\n",
    )
    assert "\n" not in out.replace("\r\n", "")


def test_bom_is_kept() -> None:
    out = set_dates("﻿" + CARD, D1, None)
    assert out.startswith("﻿---\n")
    assert out[1:] == set_dates(CARD, D1, None)


def test_body_lookalikes_are_never_touched() -> None:
    out = set_dates(CARD, None, None)
    assert "start: 2020-01-01 that is not frontmatter" in out
    out = set_dates(CARD, D1, None)
    assert out.endswith("Body text with start: 2020-01-01 that is not frontmatter.\n")


def test_block_without_final_newline_after_closing_fence() -> None:
    note = "---\ntype: card\n---"
    assert set_dates(note, D1, None) == "---\ntype: card\nstart: 2026-12-08\n---"


def test_other_fields_parse_the_same_after_the_edit() -> None:
    note = CARD.replace("tags: [", 'title: "Start: a note"\ntags: [')
    out = set_dates(note, D1, D2)
    assert 'title: "Start: a note"\n' in out


# --- refused ----------------------------------------------------------------------------


def test_refuses_a_note_without_frontmatter() -> None:
    assert reason("# Just text\n", D1, None) == "no-frontmatter"


def test_refuses_invalid_frontmatter() -> None:
    assert reason("---\ntitle: [unclosed\n---\n", D1, None) == "bad-frontmatter"


def test_refuses_end_before_start() -> None:
    assert reason(CARD, D2, D1) == "end-before-start"


def test_one_day_task_is_fine() -> None:
    assert "start: 2026-12-08\nend: 2026-12-08\n" in set_dates(CARD, D1, D1)


def test_refuses_a_duplicate_key() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-11-01\nstart: 2026-11-02\n")
    assert reason(note, D1, None) == "duplicate-key"


def test_refuses_an_indented_date_key() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nplan:\n  start: 2026-11-01\n")
    assert reason(note, D1, None) == "nested-key"


@pytest.mark.parametrize(
    "lines",
    [
        "start: |\n  2026-11-01\n",
        "start: >\n  2026-11-01\n",
        "start:\n  2026-11-01\n",
        "start: [2026-11-01]\n",
        "start: {a: 1}\n",
        "start: &d 2026-11-01\n",
        "start: 2026-11-01T10:00:00\n",
        "start: next monday\n",
    ],
)
def test_refuses_values_it_cannot_edit_safely(lines: str) -> None:
    note = CARD.replace("state: ready\n", "state: ready\n" + lines)
    assert reason(note, D1, None) == "complex-value"


def test_refused_edit_never_returns_text() -> None:
    note = CARD.replace("state: ready\n", "state: ready\nstart: 2026-11-01\nstart: 2026-11-02\n")
    with pytest.raises(DateEditError) as err:
        set_dates(note, D1, None)
    assert err.value.message  # a calm sentence for the UI
