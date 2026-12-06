# Worked strip

Source: `frontend/src/lib/domain/worked.ts` (`workedCells`, `cellFill`, `workedSummary`;
tested), `lib/state/worked.svelte.ts` (`loadWorked`), `lib/features/calendar/Calendar.svelte`
(the strip under each bar). The data: `GET /api/time/range` (see [history](history.md)).
Rules in words: `docs/DATA-MODEL.md`, "Worked strip". Milestone 3, step 06b (item 35).

```mermaid
flowchart TD
  M[Calendar shows a month] --> L[loadWorked: entries touching the month]
  V[Any change to the time log<br/>timers.version] --> L
  L -- fails --> Q[No strips; the calendar works as before]
  L --> C[workedCells: per task, per local day<br/>split at midnight, task entries with a task only]
  T[timers.now ticks every 15 s] --> C
  C --> D{Day with time?}
  D -- no --> N[Nothing drawn]
  D -- yes --> S[Faint track across the day's column<br/>darker fill = hours / FULL_DAY_SECONDS, up to full]
  S --> R{A timer running on it?}
  R -- yes --> G[Today's colour, glowing: grows on each tick]
  R -- no --> P[Project colour]
  C --> A[workedSummary → the bar's label:<br/>worked 5 h 20 min on 4 days this month]
```

Display only: nothing here writes to a note or to the time log.
