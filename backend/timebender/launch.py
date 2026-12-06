r"""Launcher (milestone 2, step 06): one double-click from the desktop.

`python -m timebender.launch --vault <path>` (what `TimeBender.cmd` runs):
1. Is TimeBender already answering on the port? Same vault: just open the page. Another
   vault: say so and stop (never two servers fighting for a port).
2. Build the frontend when there is no build or a source file is newer than it.
3. Start the server in this window and open the page once it answers.
Closing the window stops the server. Diagram: docs/logic/launcher.md
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from timebender import __main__ as server
from timebender.config import DEFAULT_HOST, DEFAULT_PORT

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
# Files that change the build besides src/ (node_modules and dist never count).
CONFIG_FILES = (
    "index.html",
    "package.json",
    "package-lock.json",
    "vite.config.ts",
    "svelte.config.js",
    "tsconfig.json",
)
WAIT_SECONDS = 30.0

Decision = Literal["start", "open", "busy"]


@dataclass(frozen=True)
class Running:
    """What answered on the port: the vault folder name from /api/health."""

    vault_name: str


def _sources(frontend: Path) -> Iterator[Path]:
    src = frontend / "src"
    if src.is_dir():
        yield from (p for p in src.rglob("*") if p.is_file())
    for name in CONFIG_FILES:
        p = frontend / name
        if p.is_file():
            yield p
    public = frontend / "public"
    if public.is_dir():
        yield from (p for p in public.rglob("*") if p.is_file())


def needs_build(frontend: Path) -> bool:
    """No build yet, or a source or config file newer than the built index.html."""
    built = frontend / "dist" / "index.html"
    if not built.is_file():
        return True
    stamp = built.stat().st_mtime
    return any(p.stat().st_mtime > stamp for p in _sources(frontend))


def decide(running: Running | None, vault_name: str) -> Decision:
    if running is None:
        return "start"
    return "open" if running.vault_name == vault_name else "busy"


def probe(url: str, timeout: float = 1.0) -> Running | None:
    """GET /api/health; None when nothing (or not TimeBender) answers."""
    try:
        with urllib.request.urlopen(f"{url}/api/health", timeout=timeout) as res:
            body = json.loads(res.read().decode("utf-8"))
    except (OSError, ValueError, urllib.error.URLError):
        return None
    if not isinstance(body, dict) or body.get("status") != "ok":
        return None
    name = body.get("vault_name")
    return Running(vault_name=name) if isinstance(name, str) else None


def build(frontend: Path) -> bool:
    npm = shutil.which("npm")
    if npm is None:
        print("timebender: npm not found; install Node.js to build the page.", file=sys.stderr)
        return False
    if not (frontend / "node_modules").is_dir():
        print("timebender: run `npm ci` in the frontend folder once first.", file=sys.stderr)
        return False
    print("Building the page (sources changed since the last build)…", flush=True)
    return subprocess.run([npm, "run", "build"], cwd=frontend, check=False).returncode == 0


def _open_when_up(url: str) -> None:
    deadline = time.monotonic() + WAIT_SECONDS
    while time.monotonic() < deadline:
        if probe(url) is not None:
            webbrowser.open(url)
            return
        time.sleep(0.3)
    print(f"timebender: the server did not answer within {WAIT_SECONDS:.0f} s.", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="timebender.launch")
    parser.add_argument("--vault", required=True, help="path to the Obsidian vault (read-only)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--data", help="TimeBender's own data folder (default: app data)")
    parser.add_argument("--backups", help="where time log backups go (default: in --data)")
    parser.add_argument("--no-browser", action="store_true", help="don't open the page")
    args = parser.parse_args(argv)

    url = f"http://{DEFAULT_HOST}:{args.port}"
    vault_name = Path(args.vault).expanduser().resolve().name
    match decide(probe(url), vault_name):
        case "open":
            print(f"TimeBender is already running on {url}; opening it.", flush=True)
            if not args.no_browser:
                webbrowser.open(url)
            return 0
        case "busy":
            print(
                f"timebender: port {args.port} is used by TimeBender with another vault; "
                "close that one or pass --port.",
                file=sys.stderr,
            )
            return 3
        case "start":
            pass

    if needs_build(FRONTEND) and not build(FRONTEND):
        return 4
    if not args.no_browser:
        threading.Thread(target=_open_when_up, args=(url,), daemon=True).start()
    print(f"TimeBender on {url}. Close this window to stop it.", flush=True)
    server_args = ["--vault", args.vault, "--port", str(args.port)]
    if args.data:
        server_args += ["--data", args.data]
    if args.backups:
        server_args += ["--backups", args.backups]
    return server.main(server_args)


if __name__ == "__main__":
    raise SystemExit(main())
