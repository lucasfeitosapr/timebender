# TimeBender

A personal project and time tool over an Obsidian vault.
Local only: no accounts, no cloud, no telemetry.

- Calendar with multi-day task bars, grouped by project; tasks without dates wait in a
  "not planned yet" list instead of leaving empty rows.
- Plan from the app: drag a task onto a day, drag a bar's ends or the whole bar (arrow keys
  too), or pick dates in a small editor. Dates go into the note as `start` / `end`, and
  every write can be undone.
- Zoom from a month down to one day; Week and Day show the hours, with each timer entry at
  its real time. Time worked shows under each bar, growing while its timer runs.
- Board by status (To do, In progress, On hold, Done); a card with a timer running is ringed.
- Time tracking: several timers at once beside a session timer, started from anywhere
  (board, list, sidebar) or with nothing attached, fixed afterwards when needed; pinned
  timers; today's time and a History tab (week or month) with totals per project and task.
- Your time log stays on this machine, outside the vault, with a backup a day and CSV export.
- Look: Frutiger Aero. Neon as a second theme later.

## Read first
1. [docs/VISION.md](docs/VISION.md): what it is and the design principles (PDA-friendly time).
2. [docs/WORKFLOW.md](docs/WORKFLOW.md): how we work in this repo (humans and agents).
3. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, folders, data flow.
4. [docs/DATA-MODEL.md](docs/DATA-MODEL.md): which frontmatter fields are read and how.
5. [docs/ROADMAP.md](docs/ROADMAP.md): milestones and steps.
6. [docs/REFERENCES.md](docs/REFERENCES.md): why each choice, with sources.

Also: [docs/THEMING.md](docs/THEMING.md) (tokens and themes) and [docs/logic/](docs/logic/README.md)
(Mermaid diagrams of what the code intends).

Status: milestone 1 (read-only calendar + board) done (5 dec); milestone 2 (timers) done
(6 dec); milestone 3 (write-back: plan on the calendar, dates into the notes) done, in
review (6 dec). Next: real use, then card details; see ROADMAP.

![Week view: hours under each day, timer entries at their real times, running timers ringed](docs/screenshots/calendar-week.png)

![Month view: bars with the time worked under them, the not-planned list on the right](docs/screenshots/calendar-month.png)

![Date editor opened from a bar: start and end, each can be removed](docs/screenshots/date-editor.png)

![Timers above the calendar, with today's entries open](docs/screenshots/today.png)

![History: a week of time, per day, project and task](docs/screenshots/history.png)

![Board by status: a card with a timer running is ringed, in whatever column its note says](docs/screenshots/board-running.png)

Screenshots use the invented example vault (`examples/dev-vault`). More in `docs/screenshots/`.

## Start it with a double-click
After the first-time setup below, make a desktop shortcut once:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\make-shortcut.ps1 -Vault "C:\path\to\vault"
```
Double-click **TimeBender** on the desktop: it builds the page if the code changed, starts
the server in a minimized window and opens 127.0.0.1:8765. Close that window to stop it.
Double-clicking again while it runs just opens the page. `TimeBender.cmd --vault "…"` in the
repo folder does the same without a shortcut.

## Your data
- The vault is read, and only a card's `start:` / `end:` lines are ever written, when you
  set dates in the app. Each write is journaled in the data folder with Undo; nothing else
  in the note changes. Time lives in `%LOCALAPPDATA%\TimeBender\timebender.db`
  (`--data <folder>` to move it; a folder inside the vault is refused).
- A copy is made once a day, before the first use of the log, in `<data>\backups\`
  (`--backups <folder>` to move them); 14 days are kept. History → "Your data" has
  **Back up now** and **CSV export** (this week or month, or everything).
- To restore: stop TimeBender, copy a backup over `timebender.db`, start again.
  Details in [docs/DATA-MODEL.md](docs/DATA-MODEL.md), "Time entries".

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

## Docs in the vault
The docs are copied into the vault as read-only notes (`projects/timebender/`), so they can be
read in Obsidian. Edit them here; refresh the copies after a merge:
```powershell
cd backend; .venv\Scripts\Activate.ps1; python -m timebender.docs_sync --vault "C:\path\to\vault" --dry-run
```
Drop `--dry-run` to write. It only touches notes it wrote itself.

## Checks
- Backend: `pytest`, `ruff check .`, `ruff format --check .`, `mypy`
- Frontend: `npm run check`, `npm test`, `npm run format:check`
