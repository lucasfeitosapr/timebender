# Date edit

Source: `backend/timebender/vault/edit.py` (`set_dates`), `frontmatter.py` (`frontmatter_span`).
Rules in words: `docs/DATA-MODEL.md`, "Write-back". Milestone 3, step 01: pure, no files.
The write around it (revision check, journal, temp file) is step 02.

## `set_dates(text, start, end)`: the note with its dates set or removed
```mermaid
flowchart TD
  A[Asked: a start and an end,<br/>each a date or 'none'] --> B{End before start?}
  B -- yes --> R1[Refuse: end-before-start]
  B -- no --> C[Set a leading BOM aside]
  C --> D{A properties block at the top?}
  D -- no --> R2[Refuse: no-frontmatter]
  D -- yes --> E{Does it read as YAML?}
  E -- no --> R3[Refuse: bad-frontmatter]
  E -- yes --> F[_check_keys: look at every line of the block]
  F --> G{start or end indented,<br/>listed twice, or not a plain date?}
  G -- yes --> R4[Refuse: nested-key · duplicate-key · complex-value]
  G -- no --> H[_apply start, then end]
  H --> I{Changed anything?}
  I -- no --> S[Return the note as it was]
  I -- yes --> V[_verify: read the result again]
  V --> W{Dates as asked, every other<br/>property the same?}
  W -- no --> R5[Refuse: verify-failed]
  W -- yes --> O[Return the new text, BOM back in front]
```

## `_apply`: one key
```mermaid
flowchart LR
  K{Line for this key?} -- no --> N{Asked for a date?}
  N -- no --> Z[Nothing]
  N -- yes --> P[Add a line: start just before end,<br/>end just after start,<br/>else at the end of the block]
  K -- yes --> M{Asked for a date?}
  M -- no --> X[Remove the line]
  M -- yes --> Y[Replace only the date:<br/>same quotes, spacing, comment, line ending]
```

Refusals carry a stable `reason` for code and a calm `message` for the page. Nothing is
half-done: the text is returned only when the whole edit passed.
