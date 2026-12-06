"""Writing a card's dates safely (milestone 3, step 02). Rules: docs/DATA-MODEL.md, "Write-back".

Every test works in tmp_path: a scratch vault and a scratch data folder.
"""

from __future__ import annotations

import datetime as dt
import os
from pathlib import Path

import pytest

from timebender.store.journal import WriteJournal
from timebender.vault import write as write_mod
from timebender.vault.edit import DateEditError
from timebender.vault.write import WriteError, note_rev, read_card, undo_write, write_dates

NOW = dt.datetime(2026, 12, 6, 11, 0, tzinfo=dt.UTC)
D1 = dt.date(2026, 12, 8)
D2 = dt.date(2026, 12, 12)

CARD = b"---\ntype: card\nproject: website\n---\n# About page\n"


@pytest.fixture
def vault(tmp_path: Path) -> Path:
    root = tmp_path / "vault"
    (root / "cards").mkdir(parents=True)
    (root / "cards" / "about.md").write_bytes(CARD)
    (root / "notes.md").write_bytes(b"---\ntype: session\n---\nhi\n")
    return root


@pytest.fixture
def journal(tmp_path: Path) -> WriteJournal:
    with WriteJournal(tmp_path / "data" / "timebender.db") as j:
        yield j


def rev_of(vault: Path, rel: str = "cards/about.md") -> str:
    return note_rev((vault / rel).read_bytes())


def reason(err: pytest.ExceptionInfo[WriteError]) -> str:
    return err.value.reason


# --- revision -------------------------------------------------------------------------------


def test_rev_is_a_hash_of_the_bytes() -> None:
    assert note_rev(CARD) == note_rev(bytes(CARD))
    assert note_rev(CARD) != note_rev(CARD.replace(b"\n", b"\r\n"))
    assert len(note_rev(CARD)) == 64


def test_read_card_gives_bytes_and_rev(vault: Path) -> None:
    data, rev = read_card(vault, "cards/about.md")
    assert data == CARD
    assert rev == note_rev(CARD)


# --- a write --------------------------------------------------------------------------------


def test_writes_dates_and_journals_before_and_after(vault: Path, journal: WriteJournal) -> None:
    result = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    after = (vault / "cards" / "about.md").read_bytes()
    dated = b"project: website\nstart: 2026-12-08\nend: 2026-12-12\n---"
    assert after == CARD.replace(b"project: website\n---", dated)
    assert result.changed
    assert result.rev == note_rev(after)
    row = journal.get(result.write_id)
    assert row is not None
    assert (row.path, row.kind, row.before, row.after, row.applied) == (
        "cards/about.md",
        "dates",
        CARD,
        after,
        True,
    )


def test_crlf_note_keeps_its_line_endings(vault: Path, journal: WriteJournal) -> None:
    note = vault / "cards" / "about.md"
    note.write_bytes(CARD.replace(b"\n", b"\r\n"))
    write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, None, now=NOW)
    data = note.read_bytes()
    assert b"start: 2026-12-08\r\n" in data
    assert data.count(b"\n") == data.count(b"\r\n")


def test_nothing_to_do_writes_nothing(vault: Path, journal: WriteJournal) -> None:
    note = vault / "cards" / "about.md"
    stamp = note.stat().st_mtime_ns
    result = write_dates(vault, journal, "cards/about.md", rev_of(vault), None, None, now=NOW)
    assert not result.changed
    assert result.rev == note_rev(CARD)
    assert note.stat().st_mtime_ns == stamp
    assert journal.recent() == []


def test_no_temp_file_is_left_behind(vault: Path, journal: WriteJournal) -> None:
    write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    assert sorted(p.name for p in (vault / "cards").iterdir()) == ["about.md"]


# --- refused before anything is written -----------------------------------------------------


def test_refuses_when_the_note_changed_since_read(vault: Path, journal: WriteJournal) -> None:
    old_rev = rev_of(vault)
    (vault / "cards" / "about.md").write_bytes(CARD + b"edited in Obsidian\n")
    with pytest.raises(WriteError) as err:
        write_dates(vault, journal, "cards/about.md", old_rev, D1, D2, now=NOW)
    assert reason(err) == "changed"
    assert (vault / "cards" / "about.md").read_bytes() == CARD + b"edited in Obsidian\n"
    assert journal.recent() == []


@pytest.mark.parametrize(
    ("rel", "why"),
    [
        ("cards/missing.md", "not-found"),
        ("../outside.md", "not-allowed"),
        ("/etc/passwd", "not-allowed"),
        ("C:/Windows/win.ini", "not-allowed"),
        (".obsidian/app.md", "not-allowed"),
        ("archive/old.md", "not-allowed"),
        ("node_modules/x.md", "not-allowed"),
        ("cards/about.txt", "not-allowed"),
        ("cards\\about.md", "not-allowed"),
        ("", "not-allowed"),
    ],
)
def test_refuses_paths_outside_what_the_scan_reads(
    vault: Path, journal: WriteJournal, rel: str, why: str
) -> None:
    (vault.parent / "outside.md").write_bytes(CARD)
    for skipped in (".obsidian/app.md", "archive/old.md", "node_modules/x.md"):
        (vault / skipped).parent.mkdir()
        (vault / skipped).write_bytes(CARD)
    (vault / "cards" / "about.txt").write_bytes(CARD)
    with pytest.raises(WriteError) as err:
        write_dates(vault, journal, rel, "x", D1, None, now=NOW)
    assert reason(err) == why
    assert (vault.parent / "outside.md").read_bytes() == CARD


def test_refuses_a_note_that_is_not_a_card(vault: Path, journal: WriteJournal) -> None:
    with pytest.raises(WriteError) as err:
        write_dates(vault, journal, "notes.md", rev_of(vault, "notes.md"), D1, None, now=NOW)
    assert reason(err) == "not-a-card"


def test_refuses_a_note_that_is_not_utf8(vault: Path, journal: WriteJournal) -> None:
    note = vault / "cards" / "about.md"
    note.write_bytes(CARD.replace(b"About", b"\xe9t\xe9"))
    with pytest.raises(WriteError) as err:
        write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, None, now=NOW)
    assert reason(err) == "unreadable"


def test_edit_refusals_pass_through_untouched(vault: Path, journal: WriteJournal) -> None:
    with pytest.raises(DateEditError):
        write_dates(vault, journal, "cards/about.md", rev_of(vault), D2, D1, now=NOW)
    assert (vault / "cards" / "about.md").read_bytes() == CARD
    assert journal.recent() == []


# --- trouble during the write ---------------------------------------------------------------


def test_locked_note_is_busy_and_untouched(
    vault: Path, journal: WriteJournal, monkeypatch: pytest.MonkeyPatch
) -> None:
    def locked(src: object, dst: object) -> None:
        raise PermissionError("in use")

    monkeypatch.setattr(write_mod.os, "replace", locked)
    monkeypatch.setattr(write_mod, "RETRY_DELAY_S", 0)
    with pytest.raises(WriteError) as err:
        write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    assert reason(err) == "busy"
    assert (vault / "cards" / "about.md").read_bytes() == CARD
    assert sorted(p.name for p in (vault / "cards").iterdir()) == ["about.md"]
    [row] = journal.recent()
    assert not row.applied


def test_a_short_lock_is_retried(
    vault: Path, journal: WriteJournal, monkeypatch: pytest.MonkeyPatch
) -> None:
    real_replace = os.replace
    calls: list[int] = []

    def once_locked(src: str, dst: str) -> None:
        calls.append(1)
        if len(calls) == 1:
            raise PermissionError("in use")
        real_replace(src, dst)

    monkeypatch.setattr(write_mod.os, "replace", once_locked)
    monkeypatch.setattr(write_mod, "RETRY_DELAY_S", 0)
    result = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, None, now=NOW)
    assert result.changed
    assert b"start: 2026-12-08" in (vault / "cards" / "about.md").read_bytes()


def test_a_change_just_before_the_swap_wins(
    vault: Path, journal: WriteJournal, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Obsidian saves between our read and our swap: we back off instead of overwriting."""
    note = vault / "cards" / "about.md"
    real_write_temp = write_mod._write_temp

    def write_temp_then_obsidian_saves(path: Path, data: bytes) -> Path:
        tmp = real_write_temp(path, data)
        note.write_bytes(CARD + b"typed meanwhile\n")
        return tmp

    monkeypatch.setattr(write_mod, "_write_temp", write_temp_then_obsidian_saves)
    with pytest.raises(WriteError) as err:
        write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, None, now=NOW)
    assert reason(err) == "changed"
    assert note.read_bytes() == CARD + b"typed meanwhile\n"
    assert sorted(p.name for p in (vault / "cards").iterdir()) == ["about.md"]


# --- undo -----------------------------------------------------------------------------------


def test_undo_puts_the_exact_bytes_back(vault: Path, journal: WriteJournal) -> None:
    note = vault / "cards" / "about.md"
    note.write_bytes(CARD.replace(b"\n", b"\r\n"))
    original = note.read_bytes()
    done = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    undone = undo_write(vault, journal, done.write_id, now=NOW)
    assert note.read_bytes() == original
    assert undone.rev == note_rev(original)
    row = journal.get(undone.write_id)
    assert row is not None
    assert (row.kind, row.undoes, row.applied) == ("undo", done.write_id, True)


def test_undo_twice_is_refused(vault: Path, journal: WriteJournal) -> None:
    done = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    undo_write(vault, journal, done.write_id, now=NOW)
    with pytest.raises(WriteError) as err:
        undo_write(vault, journal, done.write_id, now=NOW)
    assert reason(err) == "already-undone"


def test_undo_refused_when_the_note_changed_after(vault: Path, journal: WriteJournal) -> None:
    note = vault / "cards" / "about.md"
    done = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    edited = note.read_bytes() + b"more text\n"
    note.write_bytes(edited)
    with pytest.raises(WriteError) as err:
        undo_write(vault, journal, done.write_id, now=NOW)
    assert reason(err) == "changed"
    assert note.read_bytes() == edited


def test_undo_of_an_unknown_or_unapplied_write(
    vault: Path, journal: WriteJournal, monkeypatch: pytest.MonkeyPatch
) -> None:
    with pytest.raises(WriteError) as err:
        undo_write(vault, journal, "nope", now=NOW)
    assert reason(err) == "not-found"

    def locked(src: object, dst: object) -> None:
        raise PermissionError("in use")

    monkeypatch.setattr(write_mod.os, "replace", locked)
    monkeypatch.setattr(write_mod, "RETRY_DELAY_S", 0)
    with pytest.raises(WriteError):
        write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    [row] = journal.recent()
    monkeypatch.undo()
    with pytest.raises(WriteError) as err:
        undo_write(vault, journal, row.write_id, now=NOW)
    assert reason(err) == "not-found"


# --- the journal ----------------------------------------------------------------------------


def test_journal_survives_reopening(vault: Path, tmp_path: Path) -> None:
    db = tmp_path / "data" / "timebender.db"
    with WriteJournal(db) as j:
        done = write_dates(vault, j, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    with WriteJournal(db) as j:
        row = j.get(done.write_id)
        assert row is not None
        assert row.before == CARD
        assert row.recorded_at == NOW


def test_journal_lives_next_to_the_time_log(vault: Path, tmp_path: Path) -> None:
    from timebender.store.log import TimeLog

    db = tmp_path / "data" / "timebender.db"
    with TimeLog(db) as log:
        assert log.events() == []
    with WriteJournal(db) as j:
        write_dates(vault, j, "cards/about.md", rev_of(vault), D1, None, now=NOW)
    with TimeLog(db) as log:
        assert log.events() == []  # the time log is untouched


def test_recent_is_newest_first(vault: Path, journal: WriteJournal) -> None:
    a = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, None, now=NOW)
    b = write_dates(vault, journal, "cards/about.md", rev_of(vault), D1, D2, now=NOW)
    assert [r.write_id for r in journal.recent()] == [b.write_id, a.write_id]
