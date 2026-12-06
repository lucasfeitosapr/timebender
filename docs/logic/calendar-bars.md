# Calendar bars

Source: `frontend/src/lib/domain/bars.ts`, `lib/domain/dates.ts`,
`lib/features/calendar/Calendar.svelte`. Rules in words: `docs/DATA-MODEL.md`,
"How the calendar draws dates"; why: VISION principle 1.

## `layoutTask`: where a task sits in the visible month
```mermaid
flowchart TD
  A[Task dates as whole days] --> B{end before start?}
  B -- yes --> B1[Ignore end]
  B -- no --> C
  B1 --> C{Which dates?}
  C -- none --> N[Nothing to draw:<br/>goes to the not-planned list]
  C -- start and end --> F[Full bar start → end]
  C -- start only --> OE[Bar start → today, at least 4 days,<br/>fades out]
  C -- end only --> OS[4 days leading to end,<br/>fades in]
  F --> W
  OE --> W
  OS --> W{Inside the month?}
  W -- partly --> CL[Clip, mark the cut side:<br/>it runs under the edge]
  W -- yes --> BAR[Bar columns]
  W -- no --> NB[No bar this month]
  CL --> BAR
  BAR --> T
  NB --> T{Not done, and end before today?}
  T -- yes --> TAIL[Soft tail end+1 → today, clipped]
  T -- no --> DONE[No tail]
  TAIL --> R{Bar or tail visible?}
  DONE --> R
  R -- no --> N2[Nothing this month]
  R -- yes --> OUT[Draw]
```

## `labelCarry`: a name longer than its bar (M3 step 05, `lib/domain/drop.ts`)
```mermaid
flowchart LR
  L[Bar width from its days and the calendar's width<br/>vs the name's measured width] --> F{Fits?}
  F -- yes --> IN[Inside the bar, as before]
  F -- no --> E{Bar has an end?}
  E -- yes --> FI[Closed ending: the name fades inside the bar]
  E -- no, start only --> C[Name starts in the bar and carries on past it<br/>up to 120 px more, never past the month]
  C --> T{Name still longer than that?}
  T -- yes --> FT[Its last stretch fades: a fade, not ...]
  T -- no --> W[Whole name shown]
```

## Rows: why the calendar lines up with the sidebar
```mermaid
sequenceDiagram
  participant S as sidebar state
  participant SB as Sidebar
  participant C as Calendar
  S->>SB: order, collapsed, pins
  S->>C: same order, collapsed, pins
  SB->>SB: one row per project,<br/>one per task when expanded
  C->>C: the same rows, each a lane<br/>(same --row-height and borders)
```
