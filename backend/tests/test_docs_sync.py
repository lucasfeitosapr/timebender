"""Docs sync: repo docs → read-only copies in the vault (decided 5 dec, "synced copy")."""

from __future__ import annotations

from datetime import date
from pathlib import Path

import pytest

from timebender.docs_sync import MARKER, TARGET, main, sync

DAY = date(2026, 12, 6)


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    root = tmp_path / "repo"
    (root / "docs" / "logic").mkdir(parents=True)
    (root / "README.md").write_text("# TimeBender\n", encoding="utf-8")
    (root / "docs" / "VISION.md").write_text("# Vision\n", encoding="utf-8")
    (root / "docs" / "logic" / "board.md").write_text("# Board\n", encoding="utf-8")
    (root / "docs" / "prototypes").mkdir()
    (root / "docs" / "prototypes" / "x.html").write_text("<p>", encoding="utf-8")
    return root


@pytest.fixture
def vault(tmp_path: Path) -> Path:
    v = tmp_path / "vault"
    v.mkdir()
    return v


def target(vault: Path) -> Path:
    return vault / TARGET


def test_copies_readme_and_every_markdown_doc_keeping_folders(repo: Path, vault: Path) -> None:
    report = sync(repo, vault, today=DAY)
    out = target(vault)
    assert sorted(p.relative_to(out).as_posix() for p in out.rglob("*.md")) == [
        "README.md",
        "docs/VISION.md",
        "docs/logic/board.md",
    ]
    assert report.written == ["README.md", "docs/VISION.md", "docs/logic/board.md"]
    assert not (out / "docs" / "prototypes").exists()  # only Markdown


def test_each_copy_says_where_it_comes_from_and_keeps_the_text(repo: Path, vault: Path) -> None:
    sync(repo, vault, today=DAY)
    text = (target(vault) / "docs" / "VISION.md").read_text(encoding="utf-8")
    first, rest = text.split("\n", 1)
    assert first == MARKER
    assert "`docs/VISION.md`" in rest and "2026-12-06" in rest and "repo" in rest
    assert text.endswith("# Vision\n")


def test_unchanged_docs_are_not_rewritten(repo: Path, vault: Path) -> None:
    sync(repo, vault, today=DAY)
    again = sync(repo, vault, today=date(2026, 12, 9))
    assert again.written == []
    assert "2026-12-06" in (target(vault) / "README.md").read_text(encoding="utf-8")


def test_changed_doc_is_rewritten(repo: Path, vault: Path) -> None:
    sync(repo, vault, today=DAY)
    (repo / "docs" / "VISION.md").write_text("# Vision 2\n", encoding="utf-8")
    assert sync(repo, vault, today=DAY).written == ["docs/VISION.md"]


def test_removes_copies_whose_source_is_gone_but_only_its_own(repo: Path, vault: Path) -> None:
    sync(repo, vault, today=DAY)
    (repo / "docs" / "logic" / "board.md").unlink()
    mine = target(vault) / "notes-by-lucas.md"
    mine.write_text("my own note\n", encoding="utf-8")
    report = sync(repo, vault, today=DAY)
    assert report.removed == ["docs/logic/board.md"]
    assert not (target(vault) / "docs" / "logic" / "board.md").exists()
    assert mine.exists()


def test_never_overwrites_a_note_it_did_not_write(repo: Path, vault: Path) -> None:
    clash = target(vault) / "docs" / "VISION.md"
    clash.parent.mkdir(parents=True)
    clash.write_text("Lucas wrote this\n", encoding="utf-8")
    report = sync(repo, vault, today=DAY)
    assert report.skipped == ["docs/VISION.md"]
    assert clash.read_text(encoding="utf-8") == "Lucas wrote this\n"


def test_dry_run_changes_nothing(repo: Path, vault: Path) -> None:
    report = sync(repo, vault, today=DAY, dry_run=True)
    assert len(report.written) == 3
    assert not target(vault).exists()


def test_cli_refuses_a_missing_vault(repo: Path, tmp_path: Path) -> None:
    assert main(["--vault", str(tmp_path / "nope"), "--repo", str(repo)]) == 2


def test_cli_syncs(repo: Path, vault: Path) -> None:
    assert main(["--vault", str(vault), "--repo", str(repo)]) == 0
    assert (target(vault) / "README.md").exists()
