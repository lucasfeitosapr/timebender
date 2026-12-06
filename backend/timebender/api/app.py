"""FastAPI app factory. One app per Settings; no module-level state."""

from __future__ import annotations

import datetime as dt
from collections.abc import Callable

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.telemetry import TelemetryConfig
from pydantic import BaseModel

from timebender import __version__
from timebender.api.dates import dates_router
from timebender.api.schemas import StampOut, VaultOut
from timebender.api.time import time_router
from timebender.config import Settings
from timebender.vault import scan_vault
from timebender.vault.stamp import vault_stamp


class Health(BaseModel):
    status: str
    version: str
    vault_name: str


# FastAPI >= 0.16x ships OpenTelemetry hooks. They export nothing unless OTEL_* env vars
# point at a collector, but TimeBender's rule is no telemetry at all: switch every part off.
NO_TELEMETRY: TelemetryConfig = {
    "tracing": False,
    "metrics": False,
    "logs": False,
    "operation_spans": False,
    "auto_configure": False,
}


def utc_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def create_app(settings: Settings, clock: Callable[[], dt.datetime] = utc_now) -> FastAPI:
    """`clock` is injectable so tests control "now"."""
    app = FastAPI(title="TimeBender", version=__version__, telemetry=NO_TELEMETRY)

    @app.get("/api/health")
    def health() -> Health:
        # Only the folder name, never the full path, leaves the process.
        return Health(status="ok", version=__version__, vault_name=settings.vault.name)

    @app.get("/api/vault")
    def vault() -> VaultOut:
        # Sync route: FastAPI runs it in a worker thread, so file I/O doesn't block the loop.
        # Scans on every request; fine at this size. The page reloads when the stamp changes.
        stamp = vault_stamp(settings.vault)
        snapshot = scan_vault(settings.vault)
        return VaultOut.of(settings.vault.name, snapshot, dt.datetime.now(dt.timezone.utc), stamp)

    @app.get("/api/vault/stamp")
    def stamp() -> StampOut:
        # Asked every few seconds by the page (step 07): file names, sizes and times only.
        return StampOut(stamp=vault_stamp(settings.vault))

    app.include_router(time_router(settings, clock))
    app.include_router(dates_router(settings, clock))

    # Built frontend (vite build). In dev, Vite serves the UI and proxies /api here.
    if settings.frontend_dist and settings.frontend_dist.is_dir():
        app.mount("/", StaticFiles(directory=settings.frontend_dist, html=True), name="ui")

    return app
