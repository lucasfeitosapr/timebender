"""Dates API (milestone 3, step 03): the HTTP shell over the vault writer.

PUT /api/vault/dates names the revision it read in `If-Match` (RFC 9110 conditional
request): missing → 428, stale → 412. POST /api/vault/writes/{id}/undo takes a write back.
Refusals answer `detail: {reason, message}`. The journal opens per request in the data
folder (next to the time log), so reading the vault never creates it.
Rules: docs/DATA-MODEL.md, "Write-back". Diagram: docs/logic/dates-api.md
"""

from __future__ import annotations

import datetime as dt
import threading
from collections.abc import Callable
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, Response

from timebender.api.schemas import DatesIn, DatesOut, RefusalOut
from timebender.api.time import LOG_FILE
from timebender.config import Settings
from timebender.store.journal import WriteJournal
from timebender.vault.edit import DateEditError
from timebender.vault.frontmatter import FrontmatterError, split_frontmatter
from timebender.vault.normalize import parse_date
from timebender.vault.write import WriteError, read_card, undo_write, write_dates

Clock = Callable[[], dt.datetime]

STATUS: dict[str, int] = {
    "not-allowed": 403,
    "not-found": 404,
    "already-undone": 409,
    "changed": 412,
    "not-a-card": 422,
    "unreadable": 422,
    "busy": 423,
    "verify-failed": 500,
}

_REV_REQUIRED = RefusalOut(
    reason="rev-required",
    message="TimeBender needs to know which version of the note this change is for; reload.",
)


def _refuse(status: int, reason: str, message: str) -> HTTPException:
    return HTTPException(status, detail=RefusalOut(reason=reason, message=message).model_dump())


def _if_match(value: str | None) -> str:
    """The revision from an If-Match header: `"abc…"` or `abc…`; `*` is not enough here."""
    rev = (value or "").strip().removeprefix("W/").strip('"')
    if not rev or rev == "*":
        raise HTTPException(428, detail=_REV_REQUIRED.model_dump())
    return rev


def _dates_of(data: bytes) -> tuple[dt.date | None, dt.date | None]:
    try:
        meta, _ = split_frontmatter(data.decode("utf-8").removeprefix("﻿"))
        return parse_date(meta.get("start")), parse_date(meta.get("end"))
    except (UnicodeDecodeError, FrontmatterError, ValueError):
        return None, None


def dates_router(settings: Settings, clock: Clock) -> APIRouter:
    router = APIRouter(prefix="/api/vault")
    db = settings.data / LOG_FILE
    one_at_a_time = threading.Lock()  # sync routes run in a thread pool: no two swaps at once

    def refused(err: WriteError | DateEditError) -> HTTPException:
        status = STATUS.get(err.reason, 422) if isinstance(err, WriteError) else 422
        return _refuse(status, err.reason, err.message)

    @router.put("/dates")
    def put_dates(
        body: DatesIn,
        response: Response,
        if_match: Annotated[str | None, Header()] = None,
    ) -> DatesOut:
        rev = _if_match(if_match)
        with one_at_a_time, WriteJournal(db) as journal:
            try:
                result = write_dates(
                    settings.vault, journal, body.task_id, rev, body.start, body.end, now=clock()
                )
            except (WriteError, DateEditError) as err:
                raise refused(err) from err
        response.headers["ETag"] = f'"{result.rev}"'
        return DatesOut(
            task_id=body.task_id,
            start=body.start,
            end=body.end,
            rev=result.rev,
            write_id=result.write_id,
            changed=result.changed,
        )

    @router.post("/writes/{write_id}/undo")
    def undo(write_id: str, response: Response) -> DatesOut:
        with one_at_a_time, WriteJournal(db) as journal:
            row = journal.get(write_id)
            try:
                result = undo_write(settings.vault, journal, write_id, now=clock())
                data, _ = read_card(settings.vault, row.path if row else "")
            except (WriteError, DateEditError) as err:
                raise refused(err) from err
        start, end = _dates_of(data)
        response.headers["ETag"] = f'"{result.rev}"'
        assert row is not None  # undo_write refuses an unknown id
        return DatesOut(
            task_id=row.path,
            start=start,
            end=end,
            rev=result.rev,
            write_id=result.write_id,
            changed=True,
        )

    return router
