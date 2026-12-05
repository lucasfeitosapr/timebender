# Docs sync (repo → vault)

Source: `backend/timebender/docs_sync.py` (tests: `backend/tests/test_docs_sync.py`).
Why: Lucas reads the docs in Obsidian, and later cards will link to them (decided 6 dec:
"synced copy"; the repo stays the source because GitHub needs the docs there).

## `sync`: one run
```mermaid
flowchart TD
  S[Repo README.md and every docs/**/*.md<br/>Markdown only, plain path order] --> E{Note already at<br/>projects/timebender/same path?}
  E -- no --> W[Write copy:<br/>marker + where it comes from + date + the text]
  E -- yes --> M{Starts with our marker?}
  M -- no --> K[Skip and report it:<br/>never overwrite a note we did not write]
  M -- yes --> C{Text changed?}
  C -- yes --> W
  C -- no --> L[Leave it: date stays, no churn]
  W --> R
  K --> R
  L --> R[Then look at every copy in the vault folder]
  R --> G{Its source is gone<br/>and it carries our marker?}
  G -- yes --> D[Delete the copy]
  G -- no --> KEEP[Keep: still current, or someone else's note]
```

`--dry-run` walks the same path and only reports. The TimeBender server never runs this;
it is a dev tool, run by hand after a merge (WORKFLOW step 9).
