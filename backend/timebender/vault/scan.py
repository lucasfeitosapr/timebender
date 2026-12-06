"""Walk the vault and build a snapshot. Read-only: never opens a file for writing.

Notes are read as bytes (for each task's `rev`) and decoded as UTF-8 with universal newlines.
"""

from __future__ import annotations

import os
from collections import Counter
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from timebender.vault.frontmatter import FrontmatterError, first_heading, split_frontmatter
from timebender.vault.models import Issue, Project, Task, VaultSnapshot
from timebender.vault.normalize import (
    normalize_status,
    parse_date,
    parse_estimate_minutes,
    pick_raw_status,
)
from timebender.vault.rev import note_rev

IGNORED_DIRS = frozenset({"archive", "node_modules"})  # plus every dot-folder (.obsidian, .git…)


def markdown_files(root: Path) -> Iterator[Path]:
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith(".") and d not in IGNORED_DIRS)
        for name in sorted(filenames):
            if name.endswith(".md"):
                yield Path(dirpath) / name


def _inside(root: Path, path: Path) -> bool:
    try:
        path.resolve().relative_to(root)
    except ValueError:
        return False
    return True


def _universal_newlines(text: str) -> str:
    """What `read_text` used to give: CRLF and lone CR read as LF (titles never end in \\r)."""
    return text.replace("\r\n", "\n").replace("\r", "\n")


def _optional_str(meta: dict[str, Any], key: str) -> str | None:
    value = meta.get(key)
    return str(value).strip() or None if value is not None else None


def scan_vault(vault: Path) -> VaultSnapshot:
    root = vault.resolve()
    tasks: list[Task] = []
    project_titles: dict[str, str] = {}
    issues: list[Issue] = []

    for path in markdown_files(root):
        rel = path.relative_to(root).as_posix()
        if not _inside(root, path):
            issues.append(Issue(rel, "path", "links outside the vault; skipped"))
            continue
        try:
            data = path.read_bytes()  # bytes: the revision is of exactly what is on disk
            meta, body = split_frontmatter(_universal_newlines(data.decode("utf-8")))
        except (OSError, UnicodeDecodeError) as err:
            issues.append(Issue(rel, "file", f"unreadable: {err.__class__.__name__}"))
            continue
        except FrontmatterError as err:
            issues.append(Issue(rel, "frontmatter", str(err)))
            continue

        kind = meta.get("type")
        if kind == "project":
            key = _optional_str(meta, "project")
            if key:
                project_titles[key] = _optional_str(meta, "title") or first_heading(body) or key
            continue
        if kind != "card":
            continue

        def field(name: str, parse: Any, raw: object) -> Any:
            try:
                return parse(raw)
            except ValueError as err:
                issues.append(Issue(rel, name, str(err)))  # noqa: B023 (used immediately)
                return None

        start = field("start", parse_date, meta.get("start"))
        end = field("end", parse_date, meta.get("end"))
        if start and end and end < start:
            issues.append(Issue(rel, "end", f"end {end} is before start {start}; ignored"))
            end = None
        raw_status = pick_raw_status(meta)
        tasks.append(
            Task(
                id=rel,
                title=_optional_str(meta, "title") or first_heading(body) or path.stem,
                project=_optional_str(meta, "project"),
                status=normalize_status(raw_status),
                status_raw=raw_status,
                start=start,
                end=end,
                estimate_minutes=field("estimate", parse_estimate_minutes, meta.get("estimate")),
                updated=field("updated", parse_date, meta.get("updated")),
                rev=note_rev(data),
            )
        )

    counts = Counter(t.project for t in tasks if t.project)
    projects = tuple(
        Project(key=key, title=project_titles.get(key, key), task_count=n)
        for key, n in sorted(counts.items())
    )
    return VaultSnapshot(tasks=tuple(tasks), projects=projects, issues=tuple(issues))
