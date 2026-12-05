# Architecture

Status: **proposed** (backend framework and TypeScript wait for Lucas's OK).

## Shape

```
Obsidian vault (read-only)
      │  scan + parse frontmatter
      ▼
backend (Python)  ──  GET /api/vault  ──▶  frontend (Svelte 5 + Vite)
      │                                         │
      └── data/ (TimeBender's own state) ◀──────┘  timers, view prefs (milestone 2)
```

- One local process serves the API and, in builds, the frontend files.
- Binds to `127.0.0.1` only. No outbound network calls.

## Stack

| Part | Choice | Status |
|---|---|---|
| Backend language | Python | accepted |
| YAML | PyYAML (`safe_load` only) | accepted |
| HTTP | FastAPI + uvicorn | proposed |
| Frontend | Svelte 5 (runes) on Vite | accepted |
| Frontend language | TypeScript | proposed |
| Tests | pytest, Vitest | proposed |
| Lint/format | ruff (Python), svelte-check + Prettier (frontend) | proposed |
| App state storage | localStorage for view prefs; local file later | direction accepted, details in milestone 2 |

Versions checked 2026-12-05: Svelte 5.56, Vite 8.1 (current supported line). Pin exact
versions in the lockfile; upgrade on purpose, on a `chore/` branch.

## Repo layout (target)

```
timebender/
  backend/
    pyproject.toml
    timebender/
      vault/        scan.py · frontmatter.py · normalize.py   (pure core, no web code)
      api/          app.py · routes.py                        (HTTP shell)
      store/        TimeBender's own state (milestone 2)
      config.py     vault path, port, data dir
    tests/
      fixtures/example-vault/   small vault with dates, for tests and demos
  frontend/
    src/
      lib/domain/    pure TS: dates, grouping, bar layout     (unit-tested, no Svelte)
      lib/api/       client.ts: the only place that calls fetch
      lib/state/     *.svelte.ts: shared reactive state (runes)
      lib/features/  sidebar/ · calendar/ · board/ · timer/
      lib/ui/        design-system primitives (Panel, Button, GlassSurface, …)
      styles/        tokens.css · themes/aero.css · themes/neon.css
  docs/
```

## Rules that keep it maintainable

1. **Functional core, imperative shell.** Parsing, normalizing, date math and bar layout are
   pure functions with tests. I/O (files, HTTP, DOM) stays at the edges.
2. **One way in for data.** Components never call `fetch`; they read from `lib/state`,
   which loads through `lib/api`.
3. **Features don't import each other.** Shared things move to `domain`, `state` or `ui`.
4. **Themes are tokens.** Components use CSS custom properties only (`--surface-glass`,
   `--accent`, …). A theme is a file that sets tokens. Neon later = one new file.
5. **Accessible by default.** Every drag has a keyboard path; focus is visible
   (WAI-ARIA APG).
6. **Vault safety.** Only paths inside the vault root are read; YAML uses `safe_load`;
   a file that fails to parse is reported, never fatal.

## Dev loop (target)
- Backend: `uvicorn --reload` on `127.0.0.1:8765`.
- Frontend: `vite` dev server with a proxy `/api → 127.0.0.1:8765`.
- Build: `vite build` → backend serves `frontend/dist`.
- Install runs on Lucas's Windows machine (`node_modules` and `.venv` are per-OS;
  never copy them between the VM and Windows).
