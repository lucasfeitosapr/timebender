"""Split YAML frontmatter from a Markdown note. Uses yaml.safe_load only."""

from __future__ import annotations

import re
from typing import Any

import yaml

_FRONTMATTER = re.compile(r"\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\Z)", re.DOTALL)
_HEADING = re.compile(r"^#[ \t]+(.+?)[ \t]*#*[ \t]*$", re.MULTILINE)


class FrontmatterError(ValueError):
    """The note has a frontmatter block that is not a valid YAML mapping."""


def frontmatter_span(text: str) -> tuple[int, int] | None:
    """Where the YAML between the fences sits in `text` (no fences, no final newline)."""
    match = _FRONTMATTER.match(text)
    return match.span(1) if match else None


def split_frontmatter(text: str) -> tuple[dict[str, Any], str]:
    match = _FRONTMATTER.match(text)
    if not match:
        return {}, text
    try:
        data = yaml.safe_load(match.group(1))
    except yaml.YAMLError as err:
        raise FrontmatterError(f"invalid YAML: {err.__class__.__name__}") from err
    if data is None:
        data = {}
    if not isinstance(data, dict):
        raise FrontmatterError("frontmatter is not a key/value mapping")
    return {str(k): v for k, v in data.items()}, text[match.end() :]


def first_heading(body: str) -> str | None:
    match = _HEADING.search(body)
    return match.group(1) if match else None
