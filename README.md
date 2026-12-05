# TimeBender

A personal project and time tool over an Obsidian vault.
Local only: no accounts, no cloud, no telemetry.

- Calendar with multi-day task bars, grouped by project.
- Board by status.
- Time tracking with several timers running at once (milestone 2).
- Look: Frutiger Aero. Neon as a second theme later.

## Read first
1. [docs/VISION.md](docs/VISION.md): what it is and the design principles (PDA-friendly time).
2. [docs/WORKFLOW.md](docs/WORKFLOW.md): how we work in this repo (humans and agents).
3. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, folders, data flow.
4. [docs/DATA-MODEL.md](docs/DATA-MODEL.md): which frontmatter fields are read and how.
5. [docs/ROADMAP.md](docs/ROADMAP.md): milestones and steps.
6. [docs/REFERENCES.md](docs/REFERENCES.md): why each choice, with sources.

Status: milestone 1 (read-only calendar + board), step 01 (scaffold).

## Run it (Windows, PowerShell)
First time only:
```powershell
cd backend
python -m venv .venv   # `py -m venv` only if the Python launcher is installed
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
cd ..\frontend
npm ci
```
Dev (two terminals):
```powershell
# 1: backend (API on 127.0.0.1:8765)
cd backend; .venv\Scripts\Activate.ps1; python -m timebender --vault "C:\path\to\vault"
# 2: frontend (UI on 127.0.0.1:5173, proxies /api to the backend)
cd frontend; npm run dev
```
Single process: `npm run build` in `frontend`, then run only the backend and open 127.0.0.1:8765.

Dev example vault (invented data with dates, every calendar case): use
`--vault ..\examples\dev-vault`. To keep your real-vault backend running, start a second
one on another port and open it after a build:
`python -m timebender --vault ..\examples\dev-vault --port 8766` → 127.0.0.1:8766.

## Checks
- Backend: `pytest`, `ruff check .`, `ruff format --check .`, `mypy`
- Frontend: `npm run check`, `npm test`, `npm run format:check`
