# Today

Source: `frontend/src/lib/features/timers/Today.svelte` (the panel),
`features/timers/EntryRow.svelte`, `EntryFields.svelte`, `SpentChips.svelte` (shared with
[History](history.md) since step 06b),
`features/timers/AttachSelect.svelte` (the attach dropdown, shared with the strip),
`lib/domain/today.ts` (`retimeBody`, `pastEntryBody`, `liveSpent`, `spentList`,
`newestFirst`), `lib/state/timers.svelte.ts` (`retimeTimer`, `noteTimer`, `continueTimer`,
`deleteTimer`, `undoDelete`, `addPastEntry`). Server side: [time API](time-api.md).

## What the panel shows
```mermaid
flowchart TD
  B[Today · 53 min button in the strip] -->|click, saved in view prefs| P[Today panel]
  D[GET /day: entries, running, spent<br/>counted until the server's now] --> L[liveSpent: plus the time since,<br/>for each running entry]
  L --> T[On tasks · Session]
  L --> SP[spentList per project and per task,<br/>most time first]
  D --> E[newestFirst: the day's entries]
  T --> P
  SP --> P
  E --> P
```

## Editing an entry (only what changed is sent)
```mermaid
flowchart TD
  ED[Edit: from, to, attach, note] --> R{retimeBody: real clock times,<br/>not in the future?}
  R -- no --> X[Message, nothing sent]
  R -- yes --> C1{Times changed?}
  C1 -- yes --> RT[POST retime<br/>a stop before the start = next day]
  C1 -- no --> C2
  RT --> C2{Note changed?}
  C2 -- yes --> NT[POST note, empty clears it]
  C2 -- no --> C3
  NT --> C3{Attach changed?<br/>task entries only}
  C3 -- yes --> AT[POST attach]
  C3 -- no --> DONE[Close]
  AT --> DONE
```
A running entry only takes a new start; it is stopped from the strip.

## Continue, delete and undo, a past entry
```mermaid
flowchart TD
  CO[Continue on a stopped entry] --> CN[POST continue: a new running entry,<br/>same kind, task, project, note]
  DE[Delete] --> DL[POST delete] --> U[Deleted ... Undo in the strip<br/>offered until the next action]
  U -- Undo --> RS[POST restore]
  AD[+ Add a past entry: from, to, attach, note] --> PB{pastEntryBody: real times,<br/>not equal, not in the future?}
  PB -- no --> X2[Message, nothing sent]
  PB -- yes --> PS[POST entries with start and stop<br/>a stop before the start = next day]
```
