"""Copy the repo's docs into the vault as read-only notes (decided 6 dec: "synced copy").

    python -m timebender.docs_sync --vault <path>

The repo stays the source (GitHub needs the docs there). Copies land in
<vault>/projects/timebender/ and start with MARKER plus a note saying where they come from.
Safety: only Markdown is copied; a note without MARKER is never overwritten or deleted;
copies whose source is gone are removed. This is a dev tool run by hand: the TimeBender
server itself still never writes to the vault. Diagram: docs/logic/docs-sync.md
"""

from __future__ import annotations

import argparse
import sys
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

MARKER = "<!-- timebender-docs-sync: generated copy, edit the repo file -->"
TARGET = Path("projects") / "timebender"
REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Report:
    written: list[str] = field(default_factory=list)
    removed: list[str] = field(default_factory=list)
    skipped: list[str] = field(default_factory=list)  # a note we did not write is in the way


def _sources(repo: Path) -> dict[str, Path]:
    found = {"README.md": repo / "README.md"} if (repo / "README.md").is_file() else {}
    for path in (repo / "docs").rglob("*.md"):
        found[path.relative_to(repo).as_posix()] = path
    return dict(sorted(found.items()))  # plain string order, same on every OS


def _render(rel: str, body: str, today: date) -> str:
    note = (
        f"> [!info] Copy of `{rel}` from the TimeBender repo, synced {today.isoformat()}. "
        "Edit it in the repo: the next sync overwrites this note."
    )
    return f"{MARKER}\n{note}\n\n{body}"


def _body_of_copy(text: str) -> str | None:
    """The original text inside one of our copies; None if the note is not ours."""
    parts = text.split("\n", 3)
    if parts[0] != MARKER or len(parts) < 4:
        return None
    return parts[3]


def sync(repo: Path, vault: Path, *, today: date, dry_run: bool = False) -> Report:
    out = vault / TARGET
    sources = _sources(repo)
    report = Report()

    for rel, src in sources.items():
        body = src.read_text(encoding="utf-8")
        dest = out / rel
        if dest.exists():
            current = _body_of_copy(dest.read_text(encoding="utf-8"))
            if current is None:
                report.skipped.append(rel)
                continue
            if current == body:
                continue
        report.written.append(rel)
        if not dry_run:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(_render(rel, body, today), encoding="utf-8")

    if out.exists():
        for rel, path in sorted((p.relative_to(out).as_posix(), p) for p in out.rglob("*.md")):
            if rel in sources or _body_of_copy(path.read_text(encoding="utf-8")) is None:
                continue
            report.removed.append(rel)
            if not dry_run:
                path.unlink()
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="timebender.docs_sync", description=__doc__)
    parser.add_argument("--vault", required=True, help="path to the Obsidian vault")
    parser.add_argument("--repo", default=str(REPO_ROOT), help="TimeBender repo (default: here)")
    parser.add_argument("--dry-run", action="store_true", help="show what would change")
    args = parser.parse_args(argv)
    vault, repo = Path(args.vault), Path(args.repo)
    if not vault.is_dir() or not (repo / "docs").is_dir():
        print("docs_sync: --vault must be a folder and --repo must contain docs/", file=sys.stderr)
        return 2
    report = sync(repo, vault, today=date.today(), dry_run=args.dry_run)
    verb = "would " if args.dry_run else ""
    for label, items in (("write", report.written), ("remove", report.removed)):
        for rel in items:
            print(f"{verb}{label}: {rel}")
    for rel in report.skipped:
        print(f"skipped (not a synced copy, left alone): {rel}", file=sys.stderr)
    w, r, s = len(report.written), len(report.removed), len(report.skipped)
    print(f"{w} written, {r} removed, {s} skipped")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
