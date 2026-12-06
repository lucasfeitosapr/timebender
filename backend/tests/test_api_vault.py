import hashlib
from pathlib import Path

from fastapi.testclient import TestClient

from timebender.api.app import create_app
from timebender.config import Settings

EXAMPLE = Path(__file__).parent / "fixtures" / "example-vault"


def get_vault() -> dict:  # type: ignore[type-arg]
    client = TestClient(create_app(Settings.build(EXAMPLE)))
    res = client.get("/api/vault")
    assert res.status_code == 200
    return res.json()  # type: ignore[no-any-return]


def test_vault_payload_shape() -> None:
    body = get_vault()
    assert set(body) == {"vault_name", "scanned_at", "stamp", "tasks", "projects", "issues"}
    assert body["vault_name"] == "example-vault"
    assert len(body["tasks"]) == 6
    assert [p["key"] for p in body["projects"]] == ["garden", "kitchen"]


def test_task_fields_and_iso_dates() -> None:
    tasks = {t["id"]: t for t in get_vault()["tasks"]}
    rev = tasks["cards/garden/plant-tomatoes.md"].pop("rev")
    assert (
        rev == hashlib.sha256((EXAMPLE / "cards/garden/plant-tomatoes.md").read_bytes()).hexdigest()
    )
    assert tasks["cards/garden/plant-tomatoes.md"] == {
        "id": "cards/garden/plant-tomatoes.md",
        "title": "Plant tomatoes",
        "project": "garden",
        "status": "in-progress",
        "status_raw": "in-progress",
        "start": "2026-12-01",
        "end": "2026-12-04",
        "estimate_minutes": 180,
        "updated": None,
    }


def test_issues_are_reported() -> None:
    issues = {(i["path"], i["field"]) for i in get_vault()["issues"]}
    assert ("cards/kitchen/broken.md", "frontmatter") in issues


def test_no_absolute_paths_leak() -> None:
    client = TestClient(create_app(Settings.build(EXAMPLE)))
    assert str(EXAMPLE.resolve()) not in client.get("/api/vault").text
