# Drag onto a day

Source: `frontend/src/lib/domain/drop.ts` (`colAt`, `dropDates`; tested),
`lib/features/notplanned/NotPlanned.svelte` (the cards are draggable; the "Dropped" switch),
`lib/features/calendar/Calendar.svelte` (the drop target), `lib/state/dates.svelte.ts`
(`setTaskDates`). The write: [dates API](dates-api.md). Rules in words: `docs/DATA-MODEL.md`,
"Drag onto a day". Milestone 3, step 05.

```mermaid
flowchart TD
  S[Drag starts on a not-planned card<br/>its id under TimeBender's own drag type] --> O{Over the calendar?}
  O -- another kind of drag --> X[Ignored: no drop allowed]
  O -- ours --> C[colAt: the day column under the pointer<br/>highlighted, with what it will set]
  C --> D{Dropped?}
  D -- no, left or Escape --> Z[Marker cleared, nothing written]
  D -- yes --> L{Dropped: One day or Start only?}
  L -- one day --> W1[start = end = that day]
  L -- start only --> W2[start = that day, no end]
  W1 --> P[putDates with the rev the page showed]
  W2 --> P
  P -- ok --> U[Vault reloads · the card leaves the list, a bar appears<br/>strip: what changed + Undo]
  P -- refused --> R[Strip: the calm reason · vault reloads]
```

The click path stays: the card's calendar button opens the editor (WCAG 2.5.7).
