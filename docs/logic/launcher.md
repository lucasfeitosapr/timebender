# Launcher

Source: `TimeBender.cmd` (the double-click wrapper), `backend/timebender/launch.py`
(`decide`, `needs_build`, `probe`, `build`, `main`), `scripts/make-shortcut.ps1` (the desktop
shortcut). Starts the same server as `python -m timebender` (`__main__.py`).

```mermaid
flowchart TD
  S[Double-click the shortcut<br/>TimeBender.cmd --vault ...] --> V{backend .venv there?}
  V -- no --> E1[Say: first-time setup in README, pause]
  V -- yes --> P[probe: GET /api/health on the port]
  P --> D{decide}
  D -- same vault answers --> O[Open the page, done:<br/>never a second server]
  D -- another vault answers --> B[Say the port is busy, pause]
  D -- nothing answers --> N{needs_build: no build, or a source<br/>or config file newer than it?}
  N -- yes --> NB[npm run build<br/>needs npm and node_modules]
  NB -- fails --> E2[Say why, pause]
  NB -- ok --> ST
  N -- no --> ST[Start the server in this window]
  ST --> W[Background: wait until it answers,<br/>then open the browser]
  ST --> C[Window open = running<br/>close it = stopped]
```
The shortcut starts the window minimized. The vault path lives in the shortcut itself;
nothing else is stored.
