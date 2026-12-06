# Drag a bar

Source: `frontend/src/lib/domain/resize.ts` (`shownSpan`, `dragDates`, `dayDelta`, `keyStep`;
tested), `lib/features/calendar/Calendar.svelte` (pointer and keyboard handling, the preview),
`lib/state/dates.svelte.ts` (`setTaskDates`). The write: [dates API](dates-api.md). Rules in
words: `docs/DATA-MODEL.md`, "Drag a bar". Milestone 3, step 06.

```mermaid
flowchart TD
  P[Press on a bar] --> M{Where?}
  M -- first 8 px --> S[mode: start]
  M -- last 8 px --> E[mode: end]
  M -- elsewhere --> W[mode: move]
  S --> D{Pointer moved 4 px?}
  E --> D
  W --> D
  D -- no, released --> C[A click: the editor opens]
  D -- yes --> Q[dayDelta: whole columns moved<br/>dragDates: the new dates]
  Q --> V[Bar redrawn there, lifted<br/>pill: the dates it will get]
  V --> U{Released?}
  U -- moving on --> Q
  U -- cancelled --> Z[Preview dropped, nothing written]
  U -- yes, dates changed --> PUT[setTaskDates → putDates with the rev the page showed<br/>the click that follows is swallowed]
  PUT -- ok --> OK[Vault reloads · strip: what changed + Undo]
  PUT -- refused --> R[Strip: the calm reason · vault reloads]

  K[Focused bar: ← / → , Shift = end, Ctrl = start] --> KV[keyStep → dragDates on the preview]
  KV --> KE{Enter / Escape / leave}
  KE -- Enter --> PUT
  KE -- Escape or blur --> Z
```

`dragDates` works on the bar as drawn (`shownSpan`, same as `bars.ts`): a start-only bar
reaches today or 4 days, so pulling its faded end gives it an end from there.
