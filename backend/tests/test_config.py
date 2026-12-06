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


def test_data_folder_defaults_to_local_app_data(tmp_path: Path) -> None:
    from timebender.config import default_data_dir

    assert default_data_dir({"LOCALAPPDATA": "C:/Users/x/AppData/Local"}) == (
        Path("C:/Users/x/AppData/Local") / "TimeBender"
    )
    assert default_data_dir({}) == Path.home() / ".timebender"  # not Windows


def test_data_folder_can_be_chosen_and_is_not_created(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    vault.mkdir()
    settings = Settings.build(vault, data=tmp_path / "td")
    assert settings.data == (tmp_path / "td").resolve()
    assert not settings.data.exists()  # created only when the time log opens


def test_data_folder_inside_the_vault_is_refused(tmp_path: Path) -> None:
    with pytest.raises(ConfigError, match="outside the vault"):
        Settings.build(tmp_path, data=tmp_path / ".timebender")
