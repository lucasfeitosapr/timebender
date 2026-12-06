# Safe write

Source: `backend/timebender/vault/write.py` (`write_dates`, `undo_write`, `_swap`),
`backend/timebender/store/journal.py` (`WriteJournal`). The text edit itself: [date edit](date-edit.md).
Rules in words: `docs/DATA-MODEL.md`, "Write-back". Milestone 3, step 02.

## `write_dates`: from a request to a changed note
```mermaid
flowchart TD
  A[A vault-relative path, the revision the page read,<br/>a start and an end] --> B{A .md the scan would read?<br/>inside the vault, no dot-folder, archive, node_modules}
  B -- no --> R1[Refuse: not-allowed]
  B -- yes --> C{Still there?}
  C -- no --> R2[Refuse: not-found]
  C -- yes --> D[Read the note's bytes]
  D --> E{Same revision as the page read?}
  E -- no --> R3[Refuse: changed · the page reloads]
  E -- yes --> F{UTF-8 text, and a card?}
  F -- no --> R4[Refuse: unreadable · not-a-card]
  F -- yes --> G[set_dates: the new text<br/>its own refusals pass through]
  G --> H{Anything to change?}
  H -- no --> N[Nothing written, nothing journaled]
  H -- yes --> S[_swap]
```

## `_swap`: the moment the file changes
```mermaid
flowchart TD
  J[Journal: path, before, after<br/>applied = no] --> T[Write the new bytes to a temp file<br/>next to the note, flushed to disk]
  T --> K{Note still exactly what we read?}
  K -- no --> X1[Refuse: changed · temp removed<br/>the other program's save wins]
  K -- yes --> R[os.replace temp over the note]
  R --> L{Held by another program?}
  L -- yes, a few times --> W[Wait a moment, try again]
  W --> R
  L -- still held --> X2[Refuse: busy · temp removed, note untouched]
  L -- no --> M[Journal: applied = yes]
  M --> V{Reads back as the new bytes?}
  V -- no --> X3[verify-failed · the journal has both versions]
  V -- yes --> OK[New revision back to the page]
```

## `undo_write`
```mermaid
flowchart LR
  U[A write id] --> Q{An applied dates write?}
  Q -- no --> E1[not-found]
  Q -- yes --> P{Already undone?}
  P -- yes --> E2[already-undone]
  P -- no --> Z{Note still exactly what that write left?}
  Z -- no --> E3[changed · edited since, left alone]
  Z -- yes --> S2[_swap the 'before' bytes back<br/>journaled as an undo]
```

Bytes all the way: nothing is decoded and re-encoded except the edited text, so line
endings and anything else in the file stay as they were.
