# Not planned yet

Source: `frontend/src/lib/domain/notplanned.ts`, `lib/state/view.svelte.ts`,
`lib/features/notplanned/NotPlanned.svelte`, the lanes in `lib/features/calendar/Calendar.svelte`
and the task rows in `lib/features/sidebar/Sidebar.svelte`. Rules in words: `docs/DATA-MODEL.md`,
"Not planned yet"; why: VISION principle 1 (no empty rows nagging about missing dates).

## Where an undated task shows up
```mermaid
flowchart TD
  T[Task] --> U{No start and no end?<br/>isUndated}
  U -- no --> ROW[Own row in sidebar and calendar]
  U -- yes --> L{"Not planned yet" list on?}
  L -- no --> ROW
  L -- yes --> D{Done?}
  D -- yes --> HID["Hidden: only counted<br/>(+ N done, hidden)"]
  D -- no --> CARD[Card in the list, under its project<br/>notPlannedGroups, sidebar order, no project last]
  CARD --> C{Project collapsed in the list?}
  C -- yes --> HEAD[Only the project header and its count]
  C -- no --> SHOW[Card with title, edited date, status chip]
```

The list's collapsed projects are its own (`view.listCollapsed`), separate from the sidebar's.

## "Last edited" markers (off by default)
```mermaid
flowchart TD
  ON{"Last edited" on?} -- no --> NONE[No markers]
  ON -- yes --> E[Undated tasks whose updated day<br/>falls in the visible month: editMarks]
  E --> P{Project collapsed in the sidebar?}
  P -- yes --> SUM[Number on the project row:<br/>how many were edited that day]
  P -- no --> L{"Not planned yet" list on?}
  L -- yes, no task rows --> SUM
  L -- no, task has a row --> DOT[Hollow dot on its row, that day]
```

A marker is activity, not a plan: hollow, quieter than any bar, and never treated as a date.

## Saved view choices
```mermaid
sequenceDiagram
  participant B as toolbar / list header
  participant V as view state
  participant S as localStorage
  S->>V: parseViewPrefs (bad or missing data → defaults)
  B->>V: setView / toggleListProject
  V->>S: save the whole prefs object
  V-->>B: list, rows and markers redraw
```
