"""Runtime settings. Built once at startup and passed in (no globals)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

DEFAULT_HOST = "127.0.0.1"  # local only, never 0.0.0.0
DEFAULT_PORT = 8765


class ConfigError(ValueError):
    """Raised when settings are invalid (e.g. the vault folder does not exist)."""


@dataclass(frozen=True)
class Settings:
    vault: Path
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
    ) -> Settings:
        vault_path = Path(vault).expanduser().resolve()
        if not vault_path.is_dir():
            raise ConfigError(f"vault folder not found: {vault_path}")
        dist = Path(frontend_dist).resolve() if frontend_dist else None
        return cls(vault=vault_path, port=port, frontend_dist=dist)
