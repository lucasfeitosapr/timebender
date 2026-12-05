import datetime as dt
from pathlib import Path

import pytest

from timebender.vault.scan import scan_vault

EXAMPLE = Path(__file__).parent / "fixtures" / "example-vault"


def by_id(snapshot):  # type: ignore[no-untyped-def]
    return {t.id: t for t in snapshot.tasks}


def test_only_cards_outside_ignored_folders_become_tasks() -> None:
    ids = set(by_id(scan_vault(EXAMPLE)))
    assert ids == {
        "cards/garden/plant-tomatoes.md",
        "cards/garden/build-trellis.md",
        "cards/garden/compost.md",
        "cards/kitchen/fix-shelf.md",
        "cards/kitchen/odd-status.md",
        "cards/no-project.md",
    }


def test_full_task_fields() -> None:
    t = by_id(scan_vault(EXAMPLE))["cards/garden/plant-tomatoes.md"]
    assert t.title == "Plant tomatoes"
    assert t.project == "garden"
    assert (t.status, t.status_raw) == ("in-progress", "in-progress")
    assert (t.start, t.end) == (dt.date(2026, 12, 1), dt.date(2026, 12, 4))
    assert t.estimate_minutes == 180


def test_status_fallback_and_title_fallbacks() -> None:
    tasks = by_id(scan_vault(EXAMPLE))
    trellis = tasks["cards/garden/build-trellis.md"]
    assert (trellis.status, trellis.status_raw) == ("todo", "Backlog")
    assert trellis.title == "Build a trellis"  # from the heading
    compost = tasks["cards/garden/compost.md"]
    assert compost.status == "done"  # from the tag
    assert compost.title == "compost"  # from the file name
    assert tasks["cards/kitchen/odd-status.md"].status == "other"


def test_task_without_project_gets_none() -> None:
    assert by_id(scan_vault(EXAMPLE))["cards/no-project.md"].project is None


def test_bad_values_become_issues_not_crashes() -> None:
    snap = scan_vault(EXAMPLE)
    shelf = by_id(snap)["cards/kitchen/fix-shelf.md"]
    assert shelf.start == dt.date(2026, 12, 8)
    assert shelf.end is None  # end before start is dropped
    assert shelf.estimate_minutes is None
    problems = {(i.path, i.field) for i in snap.issues}
    assert ("cards/kitchen/fix-shelf.md", "end") in problems
    assert ("cards/kitchen/fix-shelf.md", "estimate") in problems
    assert ("cards/kitchen/broken.md", "frontmatter") in problems


def test_projects_come_from_tasks_with_titles_from_project_notes() -> None:
    projects = {p.key: p for p in scan_vault(EXAMPLE).projects}
    assert set(projects) == {"garden", "kitchen"}
    assert projects["garden"].title == "Garden"
    assert projects["kitchen"].title == "kitchen"
    assert projects["garden"].task_count == 3


def test_ids_use_forward_slashes_and_stay_inside_vault() -> None:
    for t in scan_vault(EXAMPLE).tasks:
        assert "\\" not in t.id
        assert not t.id.startswith("/")
        assert ".." not in t.id


def test_symlink_pointing_outside_is_skipped(tmp_path: Path) -> None:
    outside = tmp_path / "outside.md"
    outside.write_text("---\ntype: card\nproject: x\n---\n", encoding="utf-8")
    vault = tmp_path / "vault"
    vault.mkdir()
    try:
        (vault / "link.md").symlink_to(outside)
    except OSError:
        pytest.skip("symlinks need Developer Mode or admin on Windows")
    assert scan_vault(vault).tasks == ()
