# Board

Source: `frontend/src/lib/domain/board.ts`, `lib/features/board/Board.svelte`,
`lib/state/view.svelte.ts` (mode, done open, collapsed groups), the view switch in `App.svelte`.
Status rules (how `status` is read and normalized): `docs/DATA-MODEL.md`, "Status".

## `boardColumns`: which column, which group
```mermaid
flowchart TD
  T[Every task, dated or not:<br/>the board is about status, not time] --> S{Normalized status?}
  S -- todo --> C1[To do]
  S -- in-progress --> C2[In progress]
  S -- blocked --> C3["On hold<br/>(the note keeps its own word)"]
  S -- done --> C4[Done]
  S -- anything else --> C5["Other<br/>(column only exists when needed;<br/>card shows the raw value)"]
  C1 --> G
  C2 --> G
  C3 --> G
  C4 --> G
  C5 --> G[Group by project inside the column:<br/>sidebar order, unknown projects next,<br/>no project last; empty groups skipped]
```

The four known columns always show, even empty ("Nothing here."), so the board keeps its shape.

## What is open
```mermaid
flowchart TD
  M{View switch} -- Calendar --> CAL[Sidebar + calendar + not-planned list]
  M -- Board --> B[Board replaces the main area;<br/>month nav and list toggles hide]
  B --> D{Done column open?}
  D -- "no (default)" --> DC[Slim column: label and count only]
  D -- yes --> DO[Cards, like the other columns]
  B --> P{Project group collapsed?<br/>key: column/project}
  P -- yes --> PH[Header and count only]
  P -- no --> PC[Cards: title, dates if any]
```

All three choices (view, Done open, collapsed groups) are saved in the browser
(`timebender.view.v1`). Collapsing a project in one column leaves the other columns alone.
