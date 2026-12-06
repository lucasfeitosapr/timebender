"""Runtime settings. Built once at startup and passed in (no globals)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

DEFAULT_HOST = "127.0.0.1"  # local only, never 0.0.0.0
DEFAULT_PORT = 8765


class ConfigError(ValueError):
    """Raised when settings are invalid (e.g. the vault folder does not exist)."""


def default_data_dir(env: Mapping[str, str] | None = None) -> Path:
    r"""Where TimeBender keeps its own data (decision 21): never the vault, never the repo.

    Windows: %LOCALAPPDATA%\TimeBender. Elsewhere: ~/.timebender.
    """
    env = os.environ if env is None else env
    local = env.get("LOCALAPPDATA")
    return Path(local) / "TimeBender" if local else Path.home() / ".timebender"


@dataclass(frozen=True)
class Settings:
    vault: Path
    data: Path  # TimeBender's own data folder; created when the time log opens, not here
    backups: Path  # time log copies (step 08): <data>/backups unless --backups says otherwise
    host: str = DEFAULT_HOST
    port: int = DEFAULT_PORT
    frontend_dist: Path | None = None

    @classmethod
    def build(
        cls,
        vault: str | Path,
        *,
        port: int = DEFAULT_PORT,
        frontend_dist: str | Path | None = None,
        data: str | Path | None = None,
        backups: str | Path | None = None,
    ) -> Settings:
        vault_path = Path(vault).expanduser().resolve()
        if not vault_path.is_dir():
            raise ConfigError(f"vault folder not found: {vault_path}")
        data_path = Path(data).expanduser().resolve() if data else default_data_dir()
        if data_path == vault_path or vault_path in data_path.parents:
            raise ConfigError(f"the data folder must be outside the vault: {data_path}")
        backups_path = Path(backups).expanduser().resolve() if backups else data_path / "backups"
        if backups_path == vault_path or vault_path in backups_path.parents:
            raise ConfigError(f"the backups folder must be outside the vault: {backups_path}")
        dist = Path(frontend_dist).resolve() if frontend_dist else None
        return cls(
            vault=vault_path, data=data_path, backups=backups_path, port=port, frontend_dist=dist
        )
