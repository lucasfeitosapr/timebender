# Time log

Source: `backend/timebender/store/entries.py` (rules), `store/log.py` (SQLite),
`store/spent.py` (totals), `config.py` (`default_data_dir`). Model in words:
`docs/DATA-MODEL.md`, "Time entries". Decisions 16, 19–25 (vault foundation note).

## `TimeLog.append`: writing one event
```mermaid
sequenceDiagram
  participant C as caller (API, step 02)
  participant L as TimeLog
  participant DB as SQLite file
  C->>L: append(entry, kind, data, now)
  L->>DB: BEGIN IMMEDIATE (one writer at a time)
  L->>DB: read every event
  L->>L: replay → current entries,<br/>then apply the new event (checks the rules)
  alt rule broken
    L->>DB: ROLLBACK: nothing written
    L-->>C: LogError
  else fine
    L->>DB: INSERT one row, COMMIT
    L-->>C: the stored event (seq, recorded_at)
  end
```
Rows are never changed or deleted: a fix or a delete is a new event.

## `apply`: the rules for one event
```mermaid
flowchart TD
  E[Event for an entry] --> K{Kind?}
  K -- started --> S1{Entry id new?}
  S1 -- no --> X[Refuse]
  S1 -- yes --> S2{Session, and another<br/>session already running?}
  S2 -- yes --> X
  S2 -- no --> NEW[New running entry<br/>task, project, note all optional]
  K -- anything else --> U{Entry exists and<br/>is not deleted?}
  U -- "no (restored is the exception)" --> X
  U -- yes --> T{Which change?}
  T -- stopped --> ST{Running, and stop not before start?}
  ST -- yes --> OK[New entries]
  ST -- no --> X
  T -- attached --> AT{Session timer?}
  AT -- yes --> X
  AT -- no --> OK
  T -- noted --> OK
  T -- retimed --> RT{A time given; a stop only on a<br/>stopped entry; stop not before start?}
  RT -- yes --> OK
  RT -- no --> X
  T -- deleted / restored --> OK
```
All times must carry a timezone and are kept in UTC.

## `spent`: what counts
```mermaid
flowchart TD
  EN[Entries] --> D{Deleted?}
  D -- yes --> Z[Counts nothing]
  D -- no --> DUR[stop − start;<br/>running: now − start]
  DUR --> W{Which total?}
  W -- per task --> PT[Task entries with a task]
  W -- per project --> PP[Task entries with a project]
  W -- per day --> PD[One kind at a time, task or session;<br/>split at local midnight]
```
Parallel entries each count in full; the session timer is kept apart to compare against.
