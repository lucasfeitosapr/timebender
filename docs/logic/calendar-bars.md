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

## `labelSide`: where a bar's name goes (M3 step 05, `lib/domain/drop.ts`)
```mermaid
flowchart LR
  L[Bar width from its days and the calendar's width<br/>vs a rough width of its name] --> F{Fits?}
  F -- yes --> IN[Inside the bar]
  F -- no --> A{Room after it<br/>before the month ends?}
  A -- yes --> AF[Beside it, after]
  A -- no --> B{Room before it?}
  B -- yes --> BF[Beside it, before]
  B -- no --> IN2[Inside, cut short]
```
End-only bars always keep the name inside. A bar whose name is beside it is color only.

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
