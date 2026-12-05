"""FastAPI app factory. One app per Settings; no module-level state."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.telemetry import TelemetryConfig
from pydantic import BaseModel

from timebender import __version__
from timebender.config import Settings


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


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(title="TimeBender", version=__version__, telemetry=NO_TELEMETRY)

    @app.get("/api/health")
    def health() -> Health:
        # Only the folder name, never the full path, leaves the process.
        return Health(status="ok", version=__version__, vault_name=settings.vault.name)

    # Built frontend (vite build). In dev, Vite serves the UI and proxies /api here.
    if settings.frontend_dist and settings.frontend_dist.is_dir():
        app.mount("/", StaticFiles(directory=settings.frontend_dist, html=True), name="ui")

    return app
