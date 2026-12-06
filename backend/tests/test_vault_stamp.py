"""Vault fingerprint (milestone 2, step 07): changes when a note the scan reads changes."""

import os
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from timebender.api.app import create_app
from timebender.config import Settings
from timebender.vault.stamp import vault_stamp

EXAMPLE = Path(__file__).parent / "fixtures" / "example-vault"


@pytest.fixture
def vault(tmp_path: Path) -> Path:
    root = tmp_path / "vault"
    shutil.copytree(EXAMPLE, root)
    return root


def _touch_later(path: Path) -> None:
    st = path.stat()
    os.utime(path, ns=(st.st_atime_ns, st.st_mtime_ns + 5_000_000_000))


def test_same_vault_same_stamp(vault: Path) -> None:
    assert vault_stamp(vault) == vault_stamp(vault)


def test_editing_a_note_changes_it(vault: Path) -> None:
    before = vault_stamp(vault)
    _touch_later(vault / "cards" / "garden" / "plant-tomatoes.md")
    assert vault_stamp(vault) != before


def test_adding_removing_and_renaming_change_it(vault: Path) -> None:
    before = vault_stamp(vault)
    note = vault / "cards" / "garden" / "new.md"
    note.write_text("---\nproject: garden\n---\n# New\n", encoding="utf-8")
    added = vault_stamp(vault)
    assert added != before
    note.rename(note.with_name("renamed.md"))
    assert vault_stamp(vault) not in {before, added}
    note.with_name("renamed.md").unlink()
    assert vault_stamp(vault) == before


def test_what_the_scan_skips_does_not_count(vault: Path) -> None:
    before = vault_stamp(vault)
    (vault / ".obsidian").mkdir(exist_ok=True)
    (vault / ".obsidian" / "workspace.md").write_text("x", encoding="utf-8")
    (vault / "archive").mkdir(exist_ok=True)
    (vault / "archive" / "old.md").write_text("x", encoding="utf-8")
    (vault / "picture.png").write_bytes(b"x")
    assert vault_stamp(vault) == before


def test_api_stamp_matches_the_payload(vault: Path) -> None:
    client = TestClient(create_app(Settings.build(vault)))
    payload = client.get("/api/vault").json()
    stamp = client.get("/api/vault/stamp").json()
    assert stamp == {"stamp": payload["stamp"]}
    _touch_later(vault / "cards" / "garden" / "plant-tomatoes.md")
    assert client.get("/api/vault/stamp").json()["stamp"] != payload["stamp"]
