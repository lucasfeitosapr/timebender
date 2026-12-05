from pathlib import Path

import pytest

from timebender.config import ConfigError, Settings


def test_build_resolves_existing_vault(tmp_path: Path) -> None:
    settings = Settings.build(tmp_path)
    assert settings.vault == tmp_path.resolve()
    assert settings.host == "127.0.0.1"


def test_build_rejects_missing_vault(tmp_path: Path) -> None:
    with pytest.raises(ConfigError):
        Settings.build(tmp_path / "nope")
