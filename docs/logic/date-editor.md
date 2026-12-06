# Date editor

Source: `frontend/src/lib/features/dates/` (`DateEditor.svelte` the dialog, `DatesButton.svelte`
on cards and sidebar rows, `DatesStrip.svelte` the "… Undo" line), `lib/state/dates.svelte.ts`,
`lib/domain/dateedit.ts` (the rules, tested). The write itself: [dates API](dates-api.md).
Rules in words: `docs/DATA-MODEL.md`, "The editor". Milestone 3, step 04.

## Open, check, save
```mermaid
flowchart TD
  O[A bar on the calendar, or the calendar button on a card or a sidebar row<br/>click, or Enter on the focused button] --> D[Dialog opens on that task<br/>remembers the note's rev as shown]
  D --> I[Start and End inputs · Remove · One day]
  I --> C{checkDraft}
  C -- not a calendar day,<br/>or end before start --> M[Calm line under the inputs · Save off]
  M --> I
  C -- same dates as now --> X[Close, nothing written]
  C -- new dates --> P[putDates with that rev]
  P -- ok --> S[Close · vault reloads · strip: what changed + Undo]
  P -- changed / not found --> R[Vault reloads · editor keeps what was typed,<br/>now based on the note as it is · Save again]
  P -- other refusal --> E[Server's calm sentence in the editor]
  D -. Escape or Cancel .-> Q[Close · focus back on the button that opened it]
```

## Undo
```mermaid
flowchart LR
  U[Undo in the strip] --> W[undoWrite]
  W -- ok --> A[Strip: undone · vault reloads]
  W -- refused: note edited since --> B[Strip: the server's reason · nothing touched]
```

Nothing here needs a drag (WCAG 2.5.7): drags in steps 05–06 are a faster way to the same
write, never the only way. No "are you sure?" before a write: Undo instead.
