"""Launcher (milestone 2, step 06): build if needed, start once, open the page."""

from __future__ import annotations

import os
from pathlib import Path

from timebender.launch import Running, decide, needs_build


def _touch(path: Path, mtime: float) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("x", encoding="utf-8")
    os.utime(path, (mtime, mtime))


def _frontend(tmp_path: Path, *, built: float | None, newest_source: float) -> Path:
    fe = tmp_path / "frontend"
    _touch(fe / "package.json", 100)
    _touch(fe / "src" / "lib" / "App.svelte", newest_source)
    if built is not None:
        _touch(fe / "dist" / "index.html", built)
    return fe


def test_needs_a_build_when_there_is_none(tmp_path: Path) -> None:
    assert needs_build(_frontend(tmp_path, built=None, newest_source=200))


def test_needs_a_build_when_a_source_is_newer(tmp_path: Path) -> None:
    assert needs_build(_frontend(tmp_path, built=150, newest_source=200))


def test_no_build_when_the_build_is_newer_than_every_source(tmp_path: Path) -> None:
    assert not needs_build(_frontend(tmp_path, built=300, newest_source=200))


def test_config_files_count_as_sources(tmp_path: Path) -> None:
    fe = _frontend(tmp_path, built=300, newest_source=200)
    _touch(fe / "vite.config.ts", 400)
    assert needs_build(fe)


def test_node_modules_and_dist_never_count(tmp_path: Path) -> None:
    fe = _frontend(tmp_path, built=300, newest_source=200)
    _touch(fe / "node_modules" / "x" / "index.js", 900)
    _touch(fe / "dist" / "assets" / "app.js", 900)
    assert not needs_build(fe)


def test_nothing_on_the_port_means_start() -> None:
    assert decide(None, "claude-vault") == "start"


def test_the_same_vault_already_running_means_just_open() -> None:
    assert decide(Running(vault_name="claude-vault"), "claude-vault") == "open"


def test_another_vault_on_the_port_means_stop_and_say_so() -> None:
    assert decide(Running(vault_name="dev-vault"), "claude-vault") == "busy"
