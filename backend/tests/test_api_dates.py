"""Dates API (milestone 3, step 03): PUT /api/vault/dates and undo, on a copy of the example vault.

Rules: docs/DATA-MODEL.md, "Write-back" and "API: dates". The fixture vault is copied into
tmp_path for every test; the original is never written.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import shutil
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from timebender.api.app import create_app
from timebender.config import Settings

EXAMPLE = Path(__file__).parent / "fixtures" / "example-vault"
TASK = "cards/garden/plant-tomatoes.md"  # start 2026-12-01, end 2026-12-04
NOW = dt.datetime(2026, 12, 6, 12, 0, tzinfo=dt.UTC)


@pytest.fixture
def vault(tmp_path: Path) -> Path:
    root = tmp_path / "vault"
    shutil.copytree(EXAMPLE, root)
    return root


@pytest.fixture
def client(vault: Path, tmp_path: Path) -> TestClient:
    settings = Settings.build(vault, data=tmp_path / "data")
    return TestClient(create_app(settings, clock=lambda: NOW))


def task(client: TestClient, task_id: str = TASK) -> dict[str, Any]:
    tasks = {t["id"]: t for t in client.get("/api/vault").json()["tasks"]}
    return tasks[task_id]  # type: ignore[no-any-return]


def put_dates(
    client: TestClient, rev: str | None, start: str | None, end: str | None, task_id: str = TASK
) -> Any:
    headers = {} if rev is None else {"If-Match": f'"{rev}"'}
    return client.put(
        "/api/vault/dates", json={"task_id": task_id, "start": start, "end": end}, headers=headers
    )


# --- rev in GET /api/vault ------------------------------------------------------------------


def test_every_task_has_the_hash_of_its_bytes(client: TestClient, vault: Path) -> None:
    t = task(client)
    assert t["rev"] == hashlib.sha256((vault / TASK).read_bytes()).hexdigest()


def test_rev_is_of_the_bytes_not_of_the_text_read(client: TestClient, vault: Path) -> None:
    note = vault / TASK
    note.write_bytes(note.read_bytes().replace(b"\n", b"\r\n"))
    t = task(client)
    assert t["rev"] == hashlib.sha256(note.read_bytes()).hexdigest()
    assert t["title"] == "Plant tomatoes"  # CRLF still reads the same


# --- a write --------------------------------------------------------------------------------


def test_put_dates_writes_and_returns_the_new_rev(client: TestClient, vault: Path) -> None:
    res = put_dates(client, task(client)["rev"], "2026-12-08", "2026-12-12")
    assert res.status_code == 200
    body = res.json()
    assert body["task_id"] == TASK
    assert body["changed"] is True
    assert body["write_id"]
    assert (body["start"], body["end"]) == ("2026-12-08", "2026-12-12")
    data = (vault / TASK).read_bytes()
    assert b"start: 2026-12-08\nend: 2026-12-12\n" in data
    assert body["rev"] == hashlib.sha256(data).hexdigest()
    assert res.headers["ETag"] == f'"{body["rev"]}"'
    after = task(client)
    assert (after["start"], after["end"], after["rev"]) == ("2026-12-08", "2026-12-12", body["rev"])


def test_clearing_both_dates_moves_the_task_to_not_planned(client: TestClient) -> None:
    res = put_dates(client, task(client)["rev"], None, None)
    assert res.status_code == 200
    assert (task(client)["start"], task(client)["end"]) == (None, None)


def test_unquoted_if_match_is_accepted(client: TestClient) -> None:
    rev = task(client)["rev"]
    res = client.put(
        "/api/vault/dates",
        json={"task_id": TASK, "start": "2026-12-08", "end": None},
        headers={"If-Match": rev},
    )
    assert res.status_code == 200


def test_nothing_to_change_is_fine_and_writes_nothing(client: TestClient, vault: Path) -> None:
    stamp = (vault / TASK).stat().st_mtime_ns
    res = put_dates(client, task(client)["rev"], "2026-12-01", "2026-12-04")
    assert res.status_code == 200
    assert res.json()["changed"] is False
    assert res.json()["write_id"] is None
    assert (vault / TASK).stat().st_mtime_ns == stamp


# --- refusals: status and a calm reason -----------------------------------------------------


def detail(res: Any) -> dict[str, str]:
    return res.json()["detail"]  # type: ignore[no-any-return]


def test_missing_if_match_is_428(client: TestClient, vault: Path) -> None:
    before = (vault / TASK).read_bytes()
    res = put_dates(client, None, "2026-12-08", None)
    assert res.status_code == 428
    assert detail(res)["reason"] == "rev-required"
    assert (vault / TASK).read_bytes() == before


def test_stale_rev_is_412_and_nothing_is_written(client: TestClient, vault: Path) -> None:
    rev = task(client)["rev"]
    (vault / TASK).write_bytes((vault / TASK).read_bytes() + b"edited in Obsidian\n")
    edited = (vault / TASK).read_bytes()
    res = put_dates(client, rev, "2026-12-08", None)
    assert res.status_code == 412
    assert detail(res)["reason"] == "changed"
    assert detail(res)["message"]
    assert (vault / TASK).read_bytes() == edited


@pytest.mark.parametrize(
    ("task_id", "status", "why"),
    [
        ("cards/garden/gone.md", 404, "not-found"),
        ("../outside.md", 403, "not-allowed"),
        ("archive/old-card.md", 403, "not-allowed"),
        ("plain-note.md", 422, "not-a-card"),
    ],
)
def test_refused_notes(client: TestClient, task_id: str, status: int, why: str) -> None:
    res = put_dates(client, "x", "2026-12-08", None, task_id=task_id)
    assert res.status_code == status
    assert detail(res)["reason"] == why


def test_end_before_start_is_422(client: TestClient) -> None:
    res = put_dates(client, task(client)["rev"], "2026-12-12", "2026-12-08")
    assert res.status_code == 422
    assert detail(res)["reason"] == "end-before-start"


def test_a_bad_date_is_422(client: TestClient) -> None:
    res = put_dates(client, task(client)["rev"], "next monday", None)
    assert res.status_code == 422


def test_a_locked_note_is_423(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from timebender.vault import write as write_mod

    def locked(src: object, dst: object) -> None:
        raise PermissionError("in use")

    monkeypatch.setattr(write_mod.os, "replace", locked)
    monkeypatch.setattr(write_mod, "RETRY_DELAY_S", 0)
    res = put_dates(client, task(client)["rev"], "2026-12-08", None)
    assert res.status_code == 423
    assert detail(res)["reason"] == "busy"


# --- undo -----------------------------------------------------------------------------------


def test_undo_puts_the_note_back(client: TestClient, vault: Path) -> None:
    before = (vault / TASK).read_bytes()
    done = put_dates(client, task(client)["rev"], "2026-12-08", "2026-12-12").json()
    res = client.post(f"/api/vault/writes/{done['write_id']}/undo")
    assert res.status_code == 200
    body = res.json()
    assert body["task_id"] == TASK
    assert (body["start"], body["end"]) == ("2026-12-01", "2026-12-04")
    assert body["rev"] == hashlib.sha256(before).hexdigest()
    assert (vault / TASK).read_bytes() == before


def test_undo_twice_is_409(client: TestClient) -> None:
    done = put_dates(client, task(client)["rev"], "2026-12-08", None).json()
    assert client.post(f"/api/vault/writes/{done['write_id']}/undo").status_code == 200
    res = client.post(f"/api/vault/writes/{done['write_id']}/undo")
    assert res.status_code == 409
    assert detail(res)["reason"] == "already-undone"


def test_undo_after_an_edit_is_412(client: TestClient, vault: Path) -> None:
    done = put_dates(client, task(client)["rev"], "2026-12-08", None).json()
    (vault / TASK).write_bytes((vault / TASK).read_bytes() + b"more\n")
    res = client.post(f"/api/vault/writes/{done['write_id']}/undo")
    assert res.status_code == 412


def test_undo_unknown_is_404(client: TestClient) -> None:
    res = client.post("/api/vault/writes/nope/undo")
    assert res.status_code == 404


# --- where the journal lives ----------------------------------------------------------------


def test_journal_is_in_the_data_folder_not_the_vault(
    client: TestClient, vault: Path, tmp_path: Path
) -> None:
    put_dates(client, task(client)["rev"], "2026-12-08", None)
    assert (tmp_path / "data" / "timebender.db").is_file()
    assert not any(p.suffix == ".db" for p in vault.rglob("*"))
    assert not any("timebender-tmp" in p.name for p in vault.rglob("*"))


def test_reading_the_vault_creates_no_data_folder(client: TestClient, tmp_path: Path) -> None:
    client.get("/api/vault")
    assert not (tmp_path / "data").exists()


def test_no_absolute_paths_in_answers(client: TestClient, vault: Path) -> None:
    res = put_dates(client, task(client)["rev"], "2026-12-08", None)
    assert str(vault.resolve()) not in res.text
    res = put_dates(client, "stale", "2026-12-08", None)
    assert str(vault.resolve()) not in res.text
