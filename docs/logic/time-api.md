# Time API

Source: `backend/timebender/api/time.py` (routes), `api/schemas.py` (`EntryOut`, `DayOut`,
the `*In` bodies), `frontend/src/lib/api/client.ts` and `types.ts` (the mirror).
Rules themselves: [time log](time-log.md). Endpoints in words: `docs/DATA-MODEL.md`,
"Time API".

## A change to an entry (stop, attach, note, retime, delete, restore)
```mermaid
flowchart TD
  R[POST /api/time/entries/id/action] --> V{Body valid?<br/>times carry a timezone}
  V -- no --> E422[422]
  V -- yes --> F{Any time in the future?<br/>a minute of slack}
  F -- yes --> E422
  F -- no --> A{Attaching a task?}
  A -- yes --> VT{Task in the vault?}
  VT -- no --> E422
  VT -- yes --> TP[Take its title and project]
  A -- no --> O
  TP --> O[Open the time log<br/>first time: creates the data folder]
  O --> X{Entry exists?}
  X -- no --> E404[404]
  X -- yes --> W[TimeLog.append]
  W --> RU{Rules say yes?}
  RU -- no --> E409[409 with the reason]
  RU -- yes --> OUT[The entry as it is now]
```

## Start, add a past entry, continue
```mermaid
flowchart TD
  S[POST /api/time/entries] --> D[start = given or now]
  D --> P{stop given?}
  P -- yes --> PB{stop before start?}
  PB -- yes --> E409[409, nothing written]
  PB -- no --> W2[started + stopped:<br/>a past entry]
  P -- no --> W1[started: running]
  C[POST .../id/continue] --> C1[New entry, now,<br/>same kind, task, project, note]
```

## One local day
```mermaid
sequenceDiagram
  participant B as browser
  participant API as GET /api/time/day
  participant L as time log
  B->>API: date + tz_offset (minutes east of UTC)
  API->>L: every entry
  API->>API: drop deleted, local day = date 00:00 → +24h at that offset
  API->>API: entries touching the day, every running entry
  API->>API: clip to the day, then spent: tasks, session, by task, by project
  API-->>B: seconds, counted until the server's now
```

A range of days (week, month) works the same way: `GET /api/time/range`, see [history](history.md).
