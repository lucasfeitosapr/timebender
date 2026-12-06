# 0001. Write-back: dates in card frontmatter, journaled, undoable

- Status: **accepted** (Lucas, 6 dec 2026; inbox T11–T15, option (a) for each)
- Milestone: 3 (`docs/ROADMAP.md`)

## Context
Until milestone 3 TimeBender only read the vault. None of Lucas's real tasks has `start`
or `end`, so on his vault the calendar stays empty: every task waits in "not planned yet".
To plan, he needs to put a task on a day and stretch it, from TimeBender.

What we know about the notes and the tools (checked 6 dec):
- The vault is **not under git**: if a write goes wrong, Obsidian offers no way back.
- 30 cards, with flat frontmatter (`type`, `project`, `state`, `updated`, `tags` as a flow
  list). No comments or nested blocks seen.
- Obsidian Properties stores dates as `YYYY-MM-DD`, the format TimeBender already reads.
- Obsidian does not document what happens when another program changes an open note.
  Forum reports: it usually merges ("modified externally, merging changes automatically"),
  sometimes the open note shows old text until it is reopened.
- On Windows `os.replace` fails while another program holds the file open, and Python does
  not promise it is atomic there; a temp file in the same folder is the usual pattern.

## Decision
1. **Where (T11):** `start` and `end` live in each card's frontmatter, `YYYY-MM-DD`. They
   show up as date properties in Obsidian, and dates set in Obsidian show up in TimeBender.
   No sidecar file.
2. **Safety net (T12):** every write is journaled in the data folder (outside the vault):
   the note's full text before and after. The app shows "Moved … Undo", never an "Are you
   sure?" dialog. Undo writes the old text back only if the note is still exactly what
   TimeBender wrote; otherwise it says so calmly and changes nothing.
3. **How (T13):** only the top-level `start:` and `end:` lines of the frontmatter are
   changed, added or removed. Every other byte stays as it was (line endings, order,
   quoting, other fields, the body). No YAML re-dump, no new dependency. Anything the edit
   cannot do safely (a duplicate key, a multi-line value, no frontmatter) is refused.
4. **Obsidian open (T14):** TimeBender writes the file itself. Each read gives the note a
   revision (a hash of its bytes); a write must name it (HTTP `If-Match`) and is refused with
   `412` if the note changed since. The write goes to a temp file in the same folder, then
   `os.replace`; a locked file is a calm "try again", never a broken note. Step 02 tests by
   hand what Obsidian does with the note open, and the result is recorded here.
5. **Scope (T15):** dates only. `updated:` is not touched (it means "content edited").
   No estimate, status or `spent` writes in this milestone.

Also: writes only reach `type: card` notes inside the vault, by vault-relative path, in
folders the scan reads. Checks and screenshots run on scratch copies of the dev vault; the
first write to the real vault is Lucas's own.

## Consequences
- The calendar becomes useful on the real vault, and dates are plain properties Lucas owns,
  readable without TimeBender (local-first: longevity, ownership).
- The server is no longer read-only. WORKFLOW's "never by the server" rule changes to: the
  server writes only card dates, through this design.
- The journal is a new table in `timebender.db`, so the daily backup covers it.
- A moved or renamed note can't be written until the vault reloads (its path is its id).
- If Obsidian ever loses an edit in a merge, the journal still has both versions.

## References
`docs/REFERENCES.md`, "Write-back".
