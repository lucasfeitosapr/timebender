import datetime as dt

import pytest

from timebender.vault.frontmatter import FrontmatterError, first_heading, split_frontmatter


def test_split_returns_mapping_and_body() -> None:
    meta, body = split_frontmatter("---\ntype: card\nstart: 2026-12-01\n---\n# Hi\n")
    assert meta == {"type": "card", "start": dt.date(2026, 12, 1)}
    assert body == "# Hi\n"


def test_no_frontmatter_gives_empty_mapping() -> None:
    assert split_frontmatter("# Just text\n") == ({}, "# Just text\n")


def test_crlf_line_endings_are_accepted() -> None:
    meta, _ = split_frontmatter("---\r\ntype: card\r\n---\r\nbody\r\n")
    assert meta == {"type": "card"}


def test_invalid_yaml_raises() -> None:
    with pytest.raises(FrontmatterError):
        split_frontmatter("---\ntitle: [unclosed\n---\n")


def test_non_mapping_yaml_raises() -> None:
    with pytest.raises(FrontmatterError):
        split_frontmatter("---\n- a\n- b\n---\n")


def test_unsafe_yaml_tags_are_rejected() -> None:
    with pytest.raises(FrontmatterError):
        split_frontmatter("---\nx: !!python/object/apply:os.system ['echo hi']\n---\n")


def test_first_heading() -> None:
    assert first_heading("intro\n# Title here\n## sub\n") == "Title here"
    assert first_heading("no heading") is None
