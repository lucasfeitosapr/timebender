# Vault reader

Source: `backend/timebender/vault/scan.py`, `normalize.py`, `frontmatter.py`.
Rules in words: `docs/DATA-MODEL.md`.

## `scan_vault`: one pass over the notes
```mermaid
flowchart TD
  A[Walk the vault: every .md file,<br/>skip dot-folders, archive, node_modules] --> B{Inside the vault root?}
  B -- no --> I1[Issue: links outside, skip]
  B -- yes --> C{Readable, valid frontmatter?}
  C -- no --> I2[Issue: unreadable or bad frontmatter, skip]
  C -- yes --> D{type?}
  D -- project --> P[Remember the project title:<br/>title → first heading → key]
  D -- card --> T[Build a task]
  D -- anything else --> X[Ignore]
  T --> F[Parse start, end, estimate, updated<br/>a bad value becomes an issue + empty field]
  F --> G{end before start?}
  G -- yes --> I3[Issue, drop end]
  G -- no --> H
  I3 --> H[Status: pick_raw_status → normalize_status]
  H --> Z[Projects = keys used by tasks, with counts,<br/>titled from project notes when present]
```

## Status fallback: `pick_raw_status` → `normalize_status`
```mermaid
flowchart LR
  S1{status: set?} -- yes --> R[raw value]
  S1 -- no --> S2{state: set?}
  S2 -- yes --> R
  S2 -- no --> S3{a status/x tag?}
  S3 -- yes --> R
  S3 -- no --> O[other]
  R --> M{known word?<br/>backlog, idea, todo, ready,<br/>in progress, in-taiga, blocked, done}
  M -- yes --> N[todo · in-progress · blocked · done]
  M -- no --> O
```

A broken note never stops the scan: it becomes an issue and the rest goes on.
