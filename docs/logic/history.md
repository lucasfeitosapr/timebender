# History and pinned timers

Source: `frontend/src/lib/features/timers/History.svelte` (the tab),
`features/timers/EntryRow.svelte` (one entry: edit, continue, pin, delete; shared with Today),
`lib/domain/history.ts` (`weekOf`, `monthOf`, `shiftRange`, `rangeLabel`, `weekDays`,
`byDayGroups`, `filterRange`, `dayTotals`), `lib/state/history.svelte.ts` (`loadHistory`,
`moveHistory`, `historyNow`, `setHistoryProject`), `lib/domain/pins.ts` (`pinOf`, `pinKey`,
`togglePin`, `startBodyOf`, `stripRows`, `parsePins`), `lib/state/pins.svelte.ts`,
`features/timers/Timers.svelte` (the strip). Server side: `GET /api/time/range` in
`backend/timebender/api/time.py`, see [time API](time-api.md).

## The History tab
```mermaid
flowchart TD
  O[History in the View switch] --> S{Saved span?<br/>week by default}
  S -- week --> W[weekOf: Monday to Sunday holding today]
  S -- month --> M[monthOf: the calendar month]
  W --> RG[range]
  M --> RG
  NAV[‹ › This week / This month] -->|shiftRange| RG
  RG --> L[loadHistory: GET /range<br/>only the latest answer is kept]
  V[Any change to the log<br/>timers.version] --> L
  L --> F{Project filter?}
  F -- none --> A[server totals and by_day]
  F -- one project --> FR[filterRange: its entries, its by_project,<br/>its tasks; session reads 0<br/>dayTotals for the bars]
  A --> OUT[On tasks · Session, per-day bars on a week,<br/>chips per project and task, entries by day]
  FR --> OUT
```

## The range endpoint
```mermaid
sequenceDiagram
  participant UI as History tab
  participant API as GET /api/time/range
  UI->>API: start, end (days, both included), tz_offset
  API->>API: end before start, or more than 366 days? then 422
  API->>API: local start 00:00 to the day after end 00:00 at that offset
  API->>API: entries touching it, deleted ones left out
  API->>API: spent clipped to the range, by_day split at local midnight
  API-->>UI: entries, spent, by_day (only days with time)
```

## Pinned timers in the strip
```mermaid
flowchart TD
  P[Pin on a strip row or an entry row] --> K{pinOf: what is it about?}
  K -- a task --> PT[task pin]
  K -- a project only --> PP[project pin]
  K -- only a note --> PN[note pin]
  K -- nothing, or the session --> NO[no Pin link]
  PT --> SV[togglePin, saved in localStorage<br/>one pin per task, project or note]
  PP --> SV
  PN --> SV
  SV --> SR[stripRows: running timers first,<br/>each with its pin; then idle pins in order]
  SR --> ID[Idle pin: hollow dot, today's time,<br/>▶ Continue = startWith startBodyOf, Unpin]
  ID -- ▶ Continue --> RUN[a running row in its place]
  RUN -- Stop --> ID
```
Deleting an entry anywhere (Today, History) shows "Deleted … Undo" in the strip until the next
action.
