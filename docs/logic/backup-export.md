# Backups and CSV export

Source: `backend/timebender/store/backup.py` (`backup_now`, `daily_backup`, `prune`,
`list_backups`), `store/export.py` (`entries_csv`), the `/backups` and `/export.csv` routes in
`backend/timebender/api/time.py`, `frontend/src/lib/state/backup.svelte.ts`,
`lib/domain/backup.ts` (`backupSummary`), the "Your data" footer in
`features/timers/History.svelte`. Lucas picked (6 dec): a copy once a day plus a button, in
the data folder (`--backups` to move it).

## Backups
```mermaid
flowchart TD
  REQ[Any time request<br/>open_log] --> D{Already checked today?<br/>local date}
  D -- yes --> LOG[Open the log as usual]
  D -- no --> E{Is there a log file?}
  E -- no --> LOG
  E -- yes --> T{A copy made today already?}
  T -- yes --> M[Remember today] --> LOG
  T -- no --> C[backup_now: SQLite backup API<br/>timebender-YYYY-MM-DD-HHMMSS.db]
  C --> P[prune: keep the newest 14 days with a copy<br/>every copy of those days]
  P --> M
  C -- fails --> W[Warning in the server log<br/>the request goes on]
  W --> M
  B[Back up now in History] --> C2[POST /backups: backup_now]
  C2 -- no log yet --> X[409 nothing to back up yet]
```
The day's copy is the log as it was before that day's first change. Only files with the
backup name pattern are listed or removed; the folder path never leaves the server.

## CSV export
```mermaid
flowchart TD
  L[Export this week / month, or everything] --> Q{start and end given?}
  Q -- only one --> X1[422]
  Q -- both --> R{end before start?}
  R -- yes --> X2[422]
  R -- no --> T[entries touching those local days, whole]
  Q -- neither --> A[every entry]
  T --> CSV[entries_csv: oldest first, deleted left out<br/>local times at tz_offset, minutes<br/>running = no stop, minutes so far]
  A --> CSV
  CSV --> S[BOM for Excel, an apostrophe before = + - @<br/>attachment timebender-start-to-end.csv]
```
Columns: date, start, stop, minutes, kind, project, task, task_id, note.
