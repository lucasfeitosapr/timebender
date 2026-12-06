"""Change a note's dates by editing only its top-level `start:` / `end:` lines (pure).

Milestone 3, step 01. Rules: docs/DATA-MODEL.md, "Write-back"; diagram: docs/logic/date-edit.md.
Every other byte of the note stays as it was: line endings, BOM, order, quoting, comments,
other fields, the body. Anything the edit can't do safely is refused with a reason, and the
result is parsed again before it is returned, so a wrong edit never leaves this module.
"""

from __future__ import annotations

import datetime as dt
import re
from typing import Any, Literal

from timebender.vault.frontmatter import FrontmatterError, frontmatter_span, split_frontmatter
from timebender.vault.normalize import parse_date

Reason = Literal[
    "no-frontmatter",
    "bad-frontmatter",
    "end-before-start",
    "duplicate-key",
    "nested-key",
    "complex-value",
    "verify-failed",
]

_MESSAGES: dict[Reason, str] = {
    "no-frontmatter": "This note has no properties block, so its dates can't be set here.",
    "bad-frontmatter": "This note's properties can't be read, so it was left as it is.",
    "end-before-start": "The end is before the start.",
    "duplicate-key": "This note lists the same date twice, so it was left as it is.",
    "nested-key": "This note has a date inside another property, so it was left as it is.",
    "complex-value": "This note's date is written in a form TimeBender doesn't edit; "
    "change it in Obsidian.",
    "verify-failed": "The change didn't come out as expected, so the note was left as it is.",
}

_BOM = "﻿"
_KEYS = ("start", "end")
_TOP_KEY = re.compile(r"^(start|end)[ \t]*:(.*)$")
_NESTED_KEY = re.compile(r"^[ \t]+(start|end)[ \t]*:")
# A plain date, optionally quoted, optionally followed by a comment.
_DATE_VALUE = re.compile(
    r"^(?P<pre>[ \t]+)(?P<q>['\"]?)\d{4}-\d{2}-\d{2}(?P=q)(?P<post>[ \t]*(?:#.*)?)$"
)
# Nothing after the colon but maybe a comment (a null value).
_EMPTY_VALUE = re.compile(r"^(?P<post>[ \t]*(?:#.*)?)$")


class DateEditError(ValueError):
    """The edit was refused; `reason` is stable for code, `message` is for Lucas."""

    def __init__(self, reason: Reason) -> None:
        self.reason: Reason = reason
        self.message = _MESSAGES[reason]
        super().__init__(f"{reason}: {self.message}")


def set_dates(text: str, start: dt.date | None, end: dt.date | None) -> str:
    """The note with `start` and `end` set (a date) or removed (None).

    Returns `text` unchanged when there is nothing to do. Raises DateEditError otherwise.
    """
    if start is not None and end is not None and end < start:
        raise DateEditError("end-before-start")

    bom = _BOM if text.startswith(_BOM) else ""
    body = text[len(bom) :]
    span = frontmatter_span(body)
    if span is None:
        raise DateEditError("no-frontmatter")
    try:
        before, _ = split_frontmatter(body)
    except FrontmatterError as err:
        raise DateEditError("bad-frontmatter") from err

    lo, hi = span
    newline = "\r\n" if body[:lo].endswith("\r\n") else "\n"
    lines = body[lo:hi].split(newline)
    _check_keys(lines)

    wanted = {"start": start, "end": end}
    for key in _KEYS:
        _apply(lines, key, wanted[key])

    out = body[:lo] + newline.join(lines) + body[hi:]
    if out == body:
        return text
    _verify(out, before, start, end)
    return bom + out


def _find(lines: list[str], key: str) -> int | None:
    for i, line in enumerate(lines):
        match = _TOP_KEY.match(line.rstrip("\r"))
        if match and match.group(1) == key:
            return i
    return None


def _check_keys(lines: list[str]) -> None:
    seen: set[str] = set()
    for i, raw in enumerate(lines):
        line = raw.rstrip("\r")
        if _NESTED_KEY.match(line):
            raise DateEditError("nested-key")
        match = _TOP_KEY.match(line)
        if not match:
            continue
        key, rest = match.group(1), match.group(2)
        if key in seen:
            raise DateEditError("duplicate-key")
        seen.add(key)
        if not (_DATE_VALUE.match(rest) or _EMPTY_VALUE.match(rest)):
            raise DateEditError("complex-value")
        following = lines[i + 1].rstrip("\r") if i + 1 < len(lines) else ""
        if following[:1] in (" ", "\t") and following.strip():
            raise DateEditError("complex-value")  # a value continued on the next line


def _apply(lines: list[str], key: str, value: dt.date | None) -> None:
    at = _find(lines, key)
    if at is None:
        if value is not None:
            lines.insert(_insert_at(lines, key), f"{key}: {value.isoformat()}")
        return
    if value is None:
        del lines[at]
        return
    raw = lines[at]
    cr = "\r" if raw.endswith("\r") else ""
    match = _TOP_KEY.match(raw.rstrip("\r"))
    assert match is not None  # _find matched this line
    head = raw[: match.start(2)]
    rest = match.group(2)
    dated = _DATE_VALUE.match(rest)
    if dated:
        new_rest = f"{dated['pre']}{dated['q']}{value.isoformat()}{dated['q']}{dated['post']}"
    else:
        empty = _EMPTY_VALUE.match(rest)
        assert empty is not None  # _check_keys allowed only these two forms
        post = empty["post"].strip()
        new_rest = f" {value.isoformat()}" + (f" {post}" if post else "")
    lines[at] = head + new_rest + cr


def _insert_at(lines: list[str], key: str) -> int:
    """Next to the other date when there is one (start before end), else at the block's end."""
    if key == "start":
        other = _find(lines, "end")
        return other if other is not None else len(lines)
    other = _find(lines, "start")
    return other + 1 if other is not None else len(lines)


def _verify(out: str, before: dict[str, Any], start: dt.date | None, end: dt.date | None) -> None:
    try:
        after, _ = split_frontmatter(out)
        got = (parse_date(after.get("start")), parse_date(after.get("end")))
    except (FrontmatterError, ValueError) as err:
        raise DateEditError("verify-failed") from err
    others_before = {k: v for k, v in before.items() if k not in _KEYS}
    others_after = {k: v for k, v in after.items() if k not in _KEYS}
    if got != (start, end) or others_before != others_after:
        raise DateEditError("verify-failed")
