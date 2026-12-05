from pathlib import Path

from fastapi.testclient import TestClient

from timebender import __version__
from timebender.api.app import create_app
from timebender.config import Settings


def test_health_reports_ok_and_vault_name_only(tmp_path: Path) -> None:
    vault = tmp_path / "my-vault"
    vault.mkdir()
    client = TestClient(create_app(Settings.build(vault)))
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "version": __version__, "vault_name": "my-vault"}
    assert str(tmp_path) not in res.text


def test_serves_built_frontend_when_present(tmp_path: Path) -> None:
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<p>ui</p>", encoding="utf-8")
    client = TestClient(create_app(Settings.build(tmp_path, frontend_dist=dist)))
    assert "ui" in client.get("/").text
    assert client.get("/api/health").status_code == 200


def test_telemetry_is_off(tmp_path: Path) -> None:
    # Uses a private attribute on purpose: if a FastAPI upgrade changes it, this test
    # should fail and make us re-check the telemetry switch (docs/ARCHITECTURE.md).
    app = create_app(Settings.build(tmp_path))
    assert app._native_telemetry.enabled() is False
