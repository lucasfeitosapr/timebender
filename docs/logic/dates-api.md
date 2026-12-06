# Dates API

Source: `backend/timebender/api/dates.py` (`dates_router`, `_if_match`),
`backend/timebender/vault/rev.py` (`note_rev`), `frontend/src/lib/api/client.ts`
(`putDates`, `undoWrite`). What happens inside the write: [safe write](safe-write.md).
Rules in words: `docs/DATA-MODEL.md`, "API: dates". Milestone 3, step 03.

## `PUT /api/vault/dates`
```mermaid
flowchart TD
  P[The page: a task's id, its rev from GET /api/vault,<br/>the start and end it wants] --> H{If-Match names a revision?}
  H -- no, or * --> R0[428 rev-required]
  H -- yes --> L[One write at a time · journal opened in the data folder]
  L --> W[write_dates]
  W --> Q{Refused?}
  Q -- yes --> R1[The reason's status, detail = reason + message<br/>403 · 404 · 412 changed · 422 · 423 busy · 500]
  Q -- no --> OK[200: the dates, the new rev also as ETag,<br/>a write id for Undo, or none when nothing changed]
```

## `POST /api/vault/writes/{id}/undo`
```mermaid
flowchart LR
  U[A write id] --> UW[undo_write]
  UW --> Q2{Refused?}
  Q2 -- yes --> E[404 · 409 already-undone · 412 changed · 423 busy]
  Q2 -- no --> D[Read the note back · its dates now, its new rev]
```

## Where `rev` comes from
```mermaid
flowchart LR
  S[scan_vault reads each note's bytes] --> R[note_rev: SHA-256 of those bytes]
  R --> T[Task.rev in GET /api/vault]
  T --> C[putDates sends it back as If-Match]
```

The scan and the writer hash the same bytes, so a rev from the page matches the file
until something changes it. The page treats `412` as "the note changed; reload".
