# Data model

How TimeBender reads the vault, and (from milestone 3) the one thing it writes: card dates.

## Which notes
- **Tasks**: notes with `type: card`.
- **Projects**: the distinct `project:` values of tasks. Notes with `type: project` add
  a title and description when their `project:` matches.
- Ignored: `.obsidian/`, `archive/`, and every other `type` (sessions, decisions, …).
- Alignerr (`alignerr/`) is included. Its tasks are the main reason for parallel timers.

## Fields read (milestone 1)

| Field | Meaning | Notes |
|---|---|---|
| `type` | note kind | only `card` becomes a task |
| `project` | grouping key | e.g. `codecircuit`, `alignerr-rcs` |
| `status` | board column | see "Status" below |
| `title` | display name | fallback: first `# heading`, then file name |
| `start` | first planned day | `YYYY-MM-DD` (an Obsidian date property); written by TimeBender from milestone 3 |
| `end` | last planned day, inclusive | `YYYY-MM-DD` (an Obsidian date property); written by TimeBender from milestone 3 |
| `estimate` | planned effort | e.g. `3h`, `90m`, proposed |
| `updated` | last edit (existing) | not a plan date |

### Parsing rules (implemented in `backend/timebender/vault/`)
- **Title:** `title:` → first `# heading` → file name.
- **Dates:** unquoted (`2026-12-01`) or quoted (`"2026-12-01"`) ISO dates. A task may have
  only `start` or only `end`; the calendar decides how to draw it.
- **`end` before `start`:** `end` is dropped and an issue is reported.
- **Estimate:** `3h`, `90m`, `1h30m`, `1.5h` (spaces and case ignored). A bare number is
  rejected as ambiguous (hours or minutes?).
- **Ignored folders:** every dot-folder (`.obsidian`, `.git`, …), `archive/`, `node_modules/`.
  Symlinks are not followed; a link pointing outside the vault is skipped.
- **Issues, not crashes:** a bad file or value becomes an `Issue(path, field, message)`;
  the rest of the note (and the vault) still loads.
- First run on the real vault (5 dec): 27 tasks, 4 projects, 0 issues, 0 `other` statuses.

`spent` (real time spent) is computed from the time log, never stored in notes for now
(decisions 19 and 22). See "Time entries" below.

Dates go in each card's frontmatter (Lucas, 6 dec; vault decisions, item 28). See "Write-back" below.

## Status

Found on 2026-12-05: **no card has `status:`**. Cards use `state:` plus a `status/` tag,
with mixed values (`Backlog`, `idea`, `ready`, `in-taiga`, `In Progress`, `Done`, `blocked`).

Rule (decided: `status` is the field):
1. Read `status:`; if missing, read `state:`; if missing, read the `status/…` tag.
2. Normalize to one of: `todo`, `in-progress`, `blocked`, `done`.

| Raw values | Normalized |
|---|---|
| backlog, idea, todo, ready | todo |
| in progress, in-progress, in-taiga | in-progress |
| blocked | blocked |
| done | done |
| anything else | kept as-is, shown in an "other" column |

On the board `blocked` is labelled **On hold** (calmer; decided 5 dec). Only the label changes:
the notes keep their own words. Diagram: `docs/logic/board.md`.

Matching is case-insensitive. The raw value is kept on the task (`status_raw`) for display.
Unifying the notes to `status:` is a write-back step and waits for Lucas.

## API: `GET /api/vault`

Response (`VaultOut`, `backend/timebender/api/schemas.py`; mirrored in
`frontend/src/lib/api/types.ts`):

```json
{
  "vault_name": "claude-vault",
  "scanned_at": "2026-12-05T07:40:00Z",
  "tasks": [ /* Task, below */ ],
  "projects": [ { "key": "codecircuit", "title": "codecircuit", "task_count": 16 } ],
  "issues": [ { "path": "cards/x.md", "field": "estimate", "message": "…" } ]
}
```
- Only the vault **folder name** leaves the process, never absolute paths.
- Dates are `YYYY-MM-DD` strings; the frontend parses them in `lib/domain`.
- The vault is scanned on every request (cheap at this size). Since milestone 2 step 07 the
  payload carries a `stamp` (a fingerprint of the notes' names, sizes and times) and
  `GET /api/vault/stamp` returns just that; the page asks every 5 s while visible and
  reloads only when it changes. No file watcher. See `docs/logic/vault-refresh.md`.

## Normalized task (API shape)

```json
{
  "id": "linear/codecircuit/COD-275.md",
  "title": "…",
  "project": "codecircuit",
  "status": "todo",
  "status_raw": "Backlog",
  "start": null,
  "end": null,
  "estimate_minutes": null,
  "updated": "2026-11-19",
  "rev": "9f2c…"
}
```
`id` is the path relative to the vault root, with `/` separators on every OS.
`rev` (milestone 3) is the SHA-256 of the note's bytes; a date change sends it back (see
"API: dates").

## How the calendar draws dates (`frontend/src/lib/domain/bars.ts`)
Days are integers (days since 1970-01-01, UTC; `lib/domain/dates.ts`), so no time zone
or daylight-saving shift can move a bar. "Today" is the local calendar date.

| Dates | Drawn as |
|---|---|
| `start` + `end` | a bar from start to end, both inclusive |
| `start` only | a bar to today (at least 4 days) that fades out: no horizon yet |
| `end` only | 4 days leading in to `end`, fading in |
| neither | no bar: a card in the "not planned yet" list (or an empty row when the list is off) |
| not `done` and `end` before today | the bar plus a **soft tail** from `end` to today |

A bar that crosses the month edge runs under it (no rounded corner on that side).
A collapsed project shows its tasks as thin ribbons on the project row.

**The name of a narrow bar** (M3 step 05, items 35–36; `lib/domain/drop.ts` `labelCarry`):
a fade instead of "…" (Lucas). When a bar is too narrow for its name (measured with the
real font):
- **A bar with an end** (full, or end-only) keeps a closed ending: the name fades out inside
  the bar, with less padding so even a one-day bar shows its first letters.
- **A start-only bar** (no end yet, already fading out): the name starts inside and carries
  on past it into the task's own lane, up to 120 px further or the month's edge, fading
  over its last stretch if it still doesn't fit. A soft halo keeps it readable on and off
  the bar.

No "…" anywhere on the calendar.

## Not planned yet (`frontend/src/lib/domain/notplanned.ts`)
A task with neither `start` nor `end` is **undated**. With the "Not planned yet" list on
(default), undated tasks leave the sidebar and calendar rows and wait in the side list,
grouped by project in sidebar order (tasks without a project last). Done undated tasks are
hidden there, only counted. Each project collapses inside the list on its own.

"Last edited" (off by default) marks an undated task's `updated` day: a hollow dot on its
row, or a count on the project row when the task has no row (list on or project collapsed).
It shows activity, never a plan or a deadline.

View choices are browser-local (`localStorage`, key `timebender.view.v1`), never written to
the vault. Diagram: `docs/logic/not-planned.md`.

## Write-back (milestone 3; vault decisions, items 27–32)
TimeBender writes **only** `start` and `end`, **only** in `type: card` notes, and only when
Lucas asks (a drag or a date pick). Nothing else in a note changes: not `updated:`, not
status, not the body.

**Why this shape** (checked 6 dec): the vault is not under git, so TimeBender's journal is
the only undo a note has. Obsidian Properties stores dates as `YYYY-MM-DD`, the format the
reader already takes, so dates written here are date properties in Obsidian and the other
way round. Obsidian does not document what it does when another program changes an open
note (forum reports: it usually merges, sometimes shows old text until reopened), hence the
"changed since read" check, the journal, and a hand test in step 02 (result recorded below).
Editing only the date lines keeps Lucas's notes exactly as he wrote them, with no new
dependency.

**The edit** (step 01, pure: `vault/edit.py`, `set_dates`): works on the note's text,
inside the first `---` block. A request names both dates; each is a date or "none".

| Asked | Frontmatter has the key | Result |
|---|---|---|
| set a date | yes, once, a plain date or empty | only the date replaced: quotes, spacing, a trailing `# comment` kept |
| set a date | no | a line added: `start` just before `end`, `end` just after `start`, else at the end of the block |
| clear a date | yes | that line removed |
| clear a date | no | nothing to do, no write |
| anything | twice, indented (inside another property), or not a plain date (a block, a list, a time, words) | refused, the note is not touched |

Line endings (LF or CRLF) and a leading BOM are kept. `end` before `start` is refused
(the reader would drop it, see "Parsing rules"); a one-day task (`start` = `end`) is fine.
Before returning, the new text is read again: the dates must be the ones asked and every
other property must read the same, or the edit is refused (`verify-failed`).
Each refusal has a stable reason (`no-frontmatter`, `bad-frontmatter`, `end-before-start`,
`duplicate-key`, `nested-key`, `complex-value`, `verify-failed`) and a calm sentence for the page.
Checked 6 dec, in memory only: every card of the dev vault (14) and the real vault (30) takes
dates, changes them, and comes back byte for byte when they are cleared again.

**The write** (step 02: `vault/write.py` `write_dates` / `undo_write`, `store/journal.py`):
1. The note is named by its vault-relative path (`/` separators), and must be a `.md` the
   scan would read: inside the vault, not under a dot-folder, `archive/` or `node_modules/`
   (else `not-allowed`), still there (`not-found`), UTF-8 (`unreadable`), `type: card`
   (`not-a-card`).
2. Its revision is the SHA-256 of its **bytes** (`note_rev`). A write names the revision it
   was based on; a different one → `changed`, nothing written (`412` in step 03). Bytes
   everywhere: the scan's text reading turns CRLF into LF, the writer never does.
3. `set_dates` makes the new text; no difference → nothing written, nothing journaled.
4. The journal gets a row first: write id, path, kind (`dates` or `undo`), the full bytes
   before and after, time, `applied = 0` (table `writes` in `timebender.db`, next to the
   time log, so the daily backup holds it).
5. The new bytes go to a temp file next to the note (`.<name>.<id>.timebender-tmp`, never
   `.md`, so the scan can't pick it up), flushed to disk. Right before the swap the note is
   read again: if it changed (Obsidian saved meanwhile) → `changed`, temp removed.
6. `os.replace` over the note. Held by another program → tried 4 times, 0.15 s apart, then
   `busy` ("try again in a moment"), temp removed, note untouched.
7. The row is marked applied and the note is read back; it must be the new bytes
   (`verify-failed` otherwise, with both versions in the journal).
8. **Undo** of an applied `dates` write puts its "before" bytes back the same way (journaled
   as `undo`), only if the note is still exactly the "after" bytes (else `changed`), and
   only once (`already-undone`).

Each refusal has a stable reason and a calm sentence for the page. A small window remains
between the last check and the swap (milliseconds); the journal covers it.

Moved or renamed notes: the path is the id, so a write to an old path is a calm "not
found; reload". The journal keeps paths, never absolute ones.

**Obsidian with the note open** (hand test, step 02, 6 dec, Lucas + Claude; a scratch copy of
the dev vault opened in Obsidian, `cards/website/gallery.md` open with Properties showing):
1. **Note open, idle:** the new `start` / `end` showed up in Properties by themselves.
2. **Lucas typing in the body while the write happened:** Obsidian showed "merging changes"
   and kept both: the new dates and every word he typed. On disk: his first autosave was
   there before the write, the write kept it, his next save added the rest on top.
3. **Undo after he had typed more:** refused (`changed`), his text untouched. Undo of an
   older write that later edits had built on: refused too.
4. **Clean undo** (write, 4 s idle, undo): the note went back to the exact bytes from before,
   and Obsidian did not save over it afterwards.

No data was lost in any round, and no temp file was left behind.

### API: dates (step 03: `backend/timebender/api/dates.py`)
- `PUT /api/vault/dates`, body `{task_id, start, end}` (each date `YYYY-MM-DD` or `null` to
  remove it), header `If-Match: "<rev>"` with the task's `rev` from `GET /api/vault`
  (RFC 9110). The id travels in the body, not the URL, because it is a path with `/` in it.
- Answer `{task_id, start, end, rev, write_id, changed}`, the new rev also as `ETag`.
  `changed: false` and `write_id: null` when the note already had those dates.
- `POST /api/vault/writes/{write_id}/undo`: same answer, with the dates the note has again.
- Refusals: `detail: {reason, message}`, the message calm and ready for the page.

| Status | Reason |
|---|---|
| 428 | `rev-required`: no `If-Match` (or `*`) |
| 412 | `changed`: the note changed since the page read it; reload |
| 403 | `not-allowed` · 404 `not-found` · 409 `already-undone` · 423 `busy` |
| 422 | `not-a-card`, `unreadable`, and every edit refusal (`end-before-start`, …) |
| 500 | `verify-failed` |

Writes go one at a time. The journal opens per request in the data folder, so reading the
vault never creates it. The frontend's `putDates` / `undoWrite` (`lib/api/client.ts`) raise
`ApiError` with `.reason` and the message as `.detail`. Diagram: `docs/logic/dates-api.md`.

### The editor (step 04: `frontend/src/lib/features/dates/`, rules in `lib/domain/dateedit.ts`)
- **Where:** every bar on the calendar is a button; cards (board, "not planned yet") and
  sidebar task rows have a small calendar button next to ▶. All open one dialog (native
  `<dialog>`: keyboard, Escape, focus back to the opener). No drag needed (WCAG 2.5.7).
- **What:** Start and End date inputs, each with Remove; "One day" copies the start into the
  end. Empty = no date. Checked on the page with the backend's rules (a real day, end not
  before start), so a refusal from the server is rare. Same dates as now → nothing written.
- **Based on what was shown:** the dialog keeps the note's `rev` from when it opened. If the
  note changed meanwhile, the server says `changed`; the page reloads the vault, keeps what
  was typed, and the next Save is based on the note as it is now.
- **After a write:** the vault reloads, and a line under the timers strip says what changed,
  with Undo (no "are you sure?" first). Undo is refused calmly if the note was edited since.
- Checked 6 dec on a scratch copy of the dev vault (8768/5181): set, undo (exact bytes back),
  a note edited while the dialog was open (refused, then saved; the hand-added line kept),
  keyboard only (Enter on a bar, Escape back to it).

### Drag onto a day (step 05: `lib/domain/drop.ts`, `features/notplanned`, `features/calendar`)
- A "not planned yet" card can be dragged onto the calendar. The day under the pointer is
  highlighted, with what the drop will set ("9 Dec" or "from 9 Dec").
- **How long:** a switch in the list's footer, "Dropped: One day | Start only" (a view pref,
  default one day). One day writes `start` = `end`; start only writes `start` alone, drawn
  as the fading "no end yet" bar. Lucas compares both while using it (item 35).
- Same write, refusals and Undo as the editor; the write is based on the task as the page
  showed it. Only TimeBender's own cards can be dropped (a private drag type).
- Dragging is never the only way: the calendar button on the card does the same (WCAG 2.5.7).
- Checked 6 dec on a scratch copy of the dev vault (8768/5181): one-day drop, start-only drop
  (only `start:` added), Undo of a drop, the day marker.

### Drag a bar (step 06: `lib/domain/resize.ts`, `features/calendar`)
- **Where you grab** a bar decides what moves: its first or last 8 px (a quarter of a short
  bar) move its start or its end; anywhere else moves the whole bar, length kept (item 34).
- A press becomes a drag after 4 px. While dragging, the bar is lifted and a pill beside it
  shows the dates it will get. Letting go writes them; a press without a drag stays a click
  (the editor), and the click that ends a drag does not open it.
- **Rules:** whole days, to the nearest column. Moving the whole bar keeps a missing date
  missing. The start never passes the end (one day is the shortest). Dragging the faded side
  of a start-only or end-only bar gives it that date, from where it is drawn.
- **Keyboard** (WCAG 2.5.7, on a focused bar): ← / → move the bar a day, Shift+arrows its end,
  Ctrl+arrows its start. The bar redraws as you go; Enter saves, Escape or leaving the bar
  drops the change. The keyboard shortcuts milestone may remap these.
- Same write, refusals and Undo as the editor; based on the task as the page showed it.
- Checked 6 dec on a scratch copy of the dev vault (8768/5181): whole-bar move, end and start
  grips, Undo, keyboard move / Shift / Ctrl with Enter and Escape, a click still opens the
  editor, a drag out of the month; the note diff shows only `start:` / `end:` lines.

### Worked strip (step 06b: `lib/domain/worked.ts`, `features/calendar`; item 35)
- Under each task's bar, the days of the visible month with logged time for that task, from
  the time log (`GET /api/time/range`). Display only: never written to a note.
- A worked day is a faint track across its column, so worked days in a row join into one
  strip. Inside it a darker fill grows with the hours: full at 4 h (`FULL_DAY_SECONDS`),
  never thinner than 2 px. A day with a running timer is in today's colour and glows; it
  grows on each tick of the timers strip (15 s).
- Counted like History: task entries with a task, split at local midnight, a running one up
  to now. Entries without a task and the session timer have no bar, so no strip.
- Hover a piece: "3 Dec: worked 4 h". The bar's label adds "worked 5 h 20 min on 4 days this
  month" (and "a timer running").
- Reloads when the month changes and after any change to the log. If it fails, no strips;
  the calendar is unchanged.
- Checked 6 dec on 8768/5181 with scratch data: summed and split days, the running piece
  growing (< 1 min → 1 min) and turning plain after Stop, November empty, December back.

### Zoom (step 06c: `lib/domain/zoom.ts`, `state/calendar.svelte.ts`; item 37)
- The calendar shows a **month** (the default), **2 weeks** or a **week**: buttons next to
  ‹ ›, saved as a view pref. Weeks run Monday to Sunday, like History; 2 weeks is the week
  in view and the next.
- **Week and 2 weeks scroll sideways** (Lucas, 6 dec: "keep seeing the days ahead"): one
  screen holds 7 or 14 days; trackpad, Shift+wheel or the scrollbar move on, with no end
  (six screens are drawn and re-centred near an edge). The project list stays pinned on the
  left and the day header on top. A month fits the screen and does not scroll.
- ‹ › move by the zoom's own step (a month, two weeks, a week); after a scroll, › goes to the
  next Monday and ‹ back to this week's Monday. The label always says what is on screen
  ("December 2026", "30 Nov – 6 Dec 2026"). Today goes back to today.
- Changing zoom stays on today when today was in view, else on the first day that was.
- The day shown is not saved: the calendar always opens on today, at the saved zoom.
- Everything on the calendar works the same at every zoom: bars (clipped at the edges like
  at a month's), tails, dragging bars, dropping cards, worked strips (their label says
  "this week" / "these two weeks"). Hints near the right edge flip to the left.
- Checked 6 dec on 8768/5181 with scratch data: week and 2-week windows and labels, ‹ ›,
  Month from a later fortnight, Today, a one-column bar drag in week view (+1 day) and
  Undo, a card dropped on Thursday in week view, the zoom kept after a reload. Scrolling:
  label = first day on screen after scrolls, re-centring into February and back, ‹ › and
  Today after a scroll, Month ↔ Week ↔ 2 weeks landing on the right week, a panel opening
  without moving the days, a bar drag in a scrolled week.

### Hour ruler (step 06d: `lib/domain/hours.ts`, `features/calendar`; item 35)
- Lucas picked "inside the task rows" (6 dec) over a separate hours grid.
- A **Day** zoom joins Month / 2 weeks / Week: one day a screen, scrolling sideways like
  the weeks; ‹ › move a day; label "Sun 6 Dec 2026".
- In **Week** and **Day**, each day in the header shows its hours (week: 0 6 12 18; day:
  every 3 h) and faint hour lines run down the rows (week: every 6 h; day: every hour).
- Under each task's bar, the worked strip becomes **blocks at the real hours** of each
  timer entry (split at local midnight); hover: "Tue 8 Dec, 09:05–11:35 · 2 h 30 min".
  A running entry is in today's colour, glows, and ends at now, so it grows on each tick.
- The today line sits at the current time instead of mid-day.
- Month and 2 weeks keep the per-day fill strip (their columns are too narrow for hours).
- Display only, same data as the worked strip.
- Checked 6 dec on 8768/5181 with scratch data: Week ticks, lines and blocks; Day blocks
  08:00–09:30 and a running one ending at the now line, growing on a tick, turning plain
  after Stop; ‹ › by a day.

### Running look (step 06e: `runningTaskIds` in `lib/domain/attach.ts`; inbox T18, item 38)
- Lucas, 6 dec: "the board doesn't update the cards to in progress". The board column is
  the note's `status:`, which the app reads but never writes (item 32). He picked **b now,
  c later**: a running look now, a status write-back as a later step.
- A task with a timer running (any running entry with its `task_id`) gets:
  - on the **board**, a ring in today's colour round its card and a line "● timer running",
    in whatever column its note's status puts it;
  - on the **calendar**, the same ring round its bar, breathing slowly (still if the system
    asks for reduced motion); the bar's label says "a timer running".
- A timer on a project alone marks no card. Display only: nothing is written to the note.
- The ring is the colour of the today line and the running worked piece, so "now" reads the
  same everywhere.

## Time entries (milestone 2; built in step 01: `backend/timebender/store/`)
TimeBender's own data, not the vault's. Decisions (vault foundation note): 16, 17, 19–25.

**Entry**: one stretch of time. Fields: `id`, `start`, `stop` (empty while running), and
optionally a task (vault `id` plus its title at the time), a project, a short note.
`kind` is `task` (the default, even with nothing attached yet) or `session` (the outer
timer). Several entries can run at once; at most one running `session` (decided 5 dec).

**Event log**: entries are never edited in place. Every change is a new row in one SQLite
table, and the current entries are worked out by replaying the rows in order (a pure
function, tested). This gives a full history, and undo is just another event.

| Column | Type | Meaning |
|---|---|---|
| `seq` | integer, autoincrement | writing order |
| `entry_id` | text (UUID) | the entry this event changes |
| `kind` | text | one of the kinds below |
| `data` | text (JSON) | the event's fields |
| `recorded_at` | text | when it was written (UTC, ISO 8601) |

| Event | Fields | Used for |
|---|---|---|
| `started` | `start`, `kind`, optional `task_id`, `task_title`, `project`, `note` | start a timer; "continue" copies task/project/note from an earlier entry |
| `stopped` | `stop` | stop, also "stopped at…" a chosen earlier time |
| `attached` | `task_id`, `task_title`, `project` (all empty = detach) | attach a task or project later |
| `noted` | `note` | add or change the note |
| `retimed` | `start` and/or `stop` | fix times afterwards; "started at…" on a running timer |
| `deleted` / `restored` | none | delete, and undo it |

A past entry added by hand is `started` + `stopped` written together.
A data folder inside the vault is refused at startup (`config.py`).

**Rules**
- Times are instants in UTC (ISO 8601); the UI shows local time. A stop before its start
  is refused.
- A running entry keeps running until stopped (decision 23): nothing ticks, elapsed time is
  `now − start`. Long-running ones are shown calmly, never as an alarm.
- `spent` = sum of (stop, or now if running) − start over entries not deleted. Per day,
  an entry is split at local midnight. Per task by `task_id`; per project by the entry's
  project (taken from the task when a task is attached).
- Parallel entries each count in full: that is the point. So the sum over tasks can exceed
  the clock; the session timer is there to compare against.
- A note that moves or is renamed keeps its history: the entry still shows its saved title.
  Re-linking to the new path is a later feature.

**Where**: `%LOCALAPPDATA%\TimeBender\timebender.db` by default; `--data <folder>` to
change it. Never in the vault or the repo. A `meta` table holds the schema version.

**Backups** (step 08): full copies in `<data>\backups\` (`--backups <folder>` to move them,
never inside the vault), named `timebender-YYYY-MM-DD-HHMMSS.db`. One a day, before the
first use of the log that day, plus "Back up now"; the newest 14 days with a copy are kept.
To restore: stop TimeBender, copy a backup over `timebender.db`, start again.

## Time API (milestone 2, step 02: `backend/timebender/api/time.py`)
All times are ISO 8601 with a timezone; responses use UTC (`…Z`). Times in the future are
refused (one minute of slack). Errors: 404 unknown entry, 409 a rule says no (the reason is
in `detail`), 422 bad input (also an unknown `task_id`). The time log opens on the first
time request: starting the server alone creates nothing.

| Method and path | Body | Does |
|---|---|---|
| `GET /api/time/day?date=YYYY-MM-DD&tz_offset=m` | | entries touching that local day, every running entry, `spent` that day |
| `GET /api/time/range?start=…&end=…&tz_offset=m` | | step 06b: entries touching those local days (both included, at most 366), `spent` clipped to them, `by_day` seconds on tasks per day |
| `POST /api/time/entries` | `kind`, `start`, `stop`, `task_id`, `project`, `note` (all optional) | start now; with `stop`, a past entry; `kind: "session"` = the outer timer |
| `POST /api/time/entries/{id}/stop` | `at` (optional) | stop now, or "stopped at…" |
| `POST /api/time/entries/{id}/attach` | `task_id` or `project`; empty detaches | attach later; a task brings its title and project from the vault |
| `POST /api/time/entries/{id}/note` | `note` (null clears) | set the note |
| `POST /api/time/entries/{id}/retime` | `start` and/or `stop` | fix times; "started at…" sends only `start` (a running entry takes no `stop` here) |
| `POST /api/time/entries/{id}/continue` | | a new running entry like this one |
| `POST /api/time/entries/{id}/delete` · `/restore` | | delete, and undo it |
| `GET /api/time/backups` | | step 08: backups newest first (file name, size, wall-clock time), `keep_days` |
| `POST /api/time/backups` | | back up now; 409 when nothing is recorded yet |
| `GET /api/time/export.csv?start=…&end=…&tz_offset=m` | | step 08: CSV of entries touching those days, or every entry with no range |

`tz_offset` is minutes east of UTC (the browser's `-getTimezoneOffset()`); the day runs from
local midnight for 24 hours at that offset. Every entry answer carries `running` and
`seconds` (a running one counts until the server's now). The frontend mirror is
`frontend/src/lib/api/types.ts` and `client.ts`.
