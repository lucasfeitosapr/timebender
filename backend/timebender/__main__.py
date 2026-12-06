"""Entry point: python -m timebender --vault <path>"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import uvicorn

from timebender.api.app import create_app
from timebender.config import DEFAULT_PORT, ConfigError, Settings

DEFAULT_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="timebender")
    parser.add_argument("--vault", required=True, help="path to the Obsidian vault (read-only)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument(
        "--data", help=r"TimeBender's own data folder (default: %%LOCALAPPDATA%%\TimeBender)"
    )
    parser.add_argument(
        "--backups", help="where time log backups go (default: a backups folder in --data)"
    )
    args = parser.parse_args(argv)
    try:
        settings = Settings.build(
            args.vault,
            port=args.port,
            frontend_dist=DEFAULT_DIST,
            data=args.data,
            backups=args.backups,
        )
    except ConfigError as err:
        print(f"timebender: {err}", file=sys.stderr)
        return 2
    uvicorn.run(create_app(settings), host=settings.host, port=settings.port)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
