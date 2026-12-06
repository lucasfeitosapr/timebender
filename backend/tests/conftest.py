"""Shared test setup."""

from __future__ import annotations

import pytest


@pytest.fixture(autouse=True)
def _no_real_app_data(
    monkeypatch: pytest.MonkeyPatch, tmp_path_factory: pytest.TempPathFactory
) -> None:
    """Tests never touch Lucas's real %LOCALAPPDATA%\\TimeBender.

    Its own temp folder (not tmp_path), because many tests use tmp_path as the vault and a
    data folder inside the vault is refused.
    """
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path_factory.mktemp("appdata")))
