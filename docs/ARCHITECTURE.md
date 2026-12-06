# Architecture

Status: **accepted** (Lucas, 5 dec). Tooling details may still change on `chore/` branches.

## Shape

```
Obsidian vault (read; card dates written from milestone 3)
      │  ▲
      │  │  read: scan + parse frontmatter
      ▼  │  write: start/end only (If-Match, journal, temp file + os.replace)
backend (Python)  ◀─ /api/vault/* ──▶  frontend (Svelte 5 + Vite)
      │            read + PUT dates             │
      │                                         │
      └── time log (SQLite) ◀─ /api/time/* ────┘  timers, today, history
          %LOCALAPPDATA%\TimeBender\, outside vault and repo
          (backups\ inside it: a copy a day, 14 days kept)
```

- One local process serves the API and, in builds, the frontend files.
- Binds to `127.0.0.1` only. No outbound network calls.

## Stack

| Part | Choice | Status |
|---|---|---|
| Backend language | Python | accepted |
| YAML | PyYAML (`safe_load` only) | accepted |
| HTTP | FastAPI + uvicorn | accepted |
| Frontend | Svelte 5 (runes) on Vite | accepted |
| Frontend language | TypeScript, strict, everything typed | accepted |
| Tests | pytest (+ httpx2 for TestClient), Vitest | accepted |
| Types/lint/format | mypy strict + ruff (Python); svelte-check + Prettier (frontend) | accepted |
| App state storage | localStorage for view prefs (sidebar, theme, view); time log in SQLite (stdlib `sqlite3`, no new dependency), outside vault and repo | accepted (5 dec, decisions 20–21) |

Versions (2026-12-05): FastAPI 0.162, uvicorn 0.54, Pydantic 2.14, PyYAML 6.0 · Svelte 5.60,
Vite 8.4, TypeScript 6.0, Vitest 5.1. Frontend versions are exact in `package.json`; Python
pins the minor. Upgrade on purpose, on a `chore/` branch.

Version notes:
- **TypeScript stays on 6.x.** `latest` on npm is 7.0 (the native port), but `svelte-check`
  only accepts TS 5 or 6. Re-check its peer range before moving.
- **No telemetry.** FastAPI 0.16x ships OpenTelemetry hooks. They export nothing unless
  `OTEL_*` env vars point at a collector, but `create_app` switches every part off anyway
  (`NO_TELEMETRY`), and a test fails if an upgrade turns it back on.
- **Static files** are served with Starlette's `StaticFiles` (stable, well known) rather
  than the newer `app.frontend()`.
- Types between backend and frontend: Pydantic models ↔ `frontend/src/lib/api/types.ts`,
  kept in sync by hand. Generating TS types from the OpenAPI schema is a later option.

## Repo layout

As of milestone 3 (6 dec). Marked _later_: planned, not there yet.

```
timebender/
  backend/
    pyproject.toml
    timebender/
      vault/        scan.py · frontmatter.py · normalize.py · models.py · stamp.py
                    · edit.py (date lines only)                 (pure core)
                    · rev.py (a note's revision: SHA-256 of its bytes)
                    · write.py: the only vault writer (revision check, journal, swap)
      api/          app.py · schemas.py · time.py · dates.py  (HTTP shell)
      store/        time log: log.py (SQLite event log) · entries.py (events → entries)
                    · spent.py (totals) · backup.py · export.py (CSV)
                    · journal.py (every vault write, before/after)
      config.py     vault path, port, data and backups folders
      launch.py     double-click start: build if needed, start once, open the page
      docs_sync.py  dev tool: repo docs → read-only copies in the vault
    tests/
      fixtures/example-vault/   small vault of edge cases, for parser tests
  examples/
    dev-vault/      invented notes with dates: every calendar case, for development
  frontend/
    src/
      lib/domain/    pure TS: dates, grouping, bars, sidebar colours, not-planned,
                     board columns, view prefs, timers, attach, today, history,
                     pins, vault refresh, backups, date edits, drop, resize,
                     worked strip, zoom, hours        (unit-tested, no Svelte)
      lib/api/       client.ts: the only place that calls fetch
      lib/state/     *.svelte.ts: shared reactive state (runes)
      lib/features/  sidebar/ · calendar/ · notplanned/ · board/ · timers/ · dates/
      lib/theme/     theme prefs (validated, saved)
      lib/ui/        primitives: GlassWindow, Panel, Button, ButtonGroup, Swatch, ProjectBar
      styles/        primitives.css · base.css · themes/eco.css · themes/neon.css (later)
  scripts/
    make-shortcut.ps1  desktop shortcut to TimeBender.cmd (run once)
  TimeBender.cmd    the launcher: runs `python -m timebender.launch` from backend/.venv
  docs/
    logic/         Mermaid diagrams: what the code intends
    prototypes/    design prototypes (HTML)
    screenshots/   milestone screenshots, from the dev example vault
```

## Rules that keep it maintainable

1. **Functional core, imperative shell.** Parsing, normalizing, date math and bar layout are
   pure functions with tests. I/O (files, HTTP, DOM) stays at the edges.
2. **One way in for data.** Components never call `fetch`; they read from `lib/state`,
   which loads through `lib/api`.
3. **Features don't import each other.** Shared things move to `domain`, `state` or `ui`.
4. **Themes are tokens.** Three layers (primitives → semantic → variants); components
   read semantic tokens only. A theme is one file. Details: `docs/THEMING.md`.
5. **Accessible by default.** Every drag has a keyboard path; focus is visible
   (WAI-ARIA APG).
6. **Core types ≠ API types.** `vault/models.py` (frozen dataclasses) is the core;
   `api/schemas.py` (Pydantic) is the contract. Conversion is explicit (`TaskOut.of`), so
   either side can change without dragging the other.
7. **Vault safety.** Only paths inside the vault root are read; YAML uses `safe_load`;
   a file that fails to parse is reported, never fatal. Writes go through `vault/write.py`
   alone: card `start` / `end` lines only, If-Match, journaled with Undo (DATA-MODEL
   "Write-back").

## Dev loop
- Backend: `uvicorn --reload` on `127.0.0.1:8765`.
- Frontend: `vite` dev server with a proxy `/api → 127.0.0.1:8765`.
- Build: `vite build` → backend serves `frontend/dist`.
- Daily use: `TimeBender.cmd` (or its desktop shortcut) rebuilds when a frontend source is
  newer than the build, starts the backend on 8765 and opens the page.
- Install runs on Lucas's Windows machine (`node_modules` and `.venv` are per-OS;
  never copy them between the VM and Windows).
