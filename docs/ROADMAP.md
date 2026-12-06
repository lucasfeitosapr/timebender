# Roadmap

Small steps, one branch each. Status: `todo` · `in-progress` · `review` · `done`.

## Milestone 1: read-only calendar + board (done, 5 dec)
What Lucas sees at the end: run one command, open a local page with
projects on the left (collapse, expand, reorder, tinted when expanded),
a month calendar with multi-day bars, and a board by status. Frutiger Aero look.
The vault is never modified.

| Step | Branch | What | Status |
|---|---|---|---|
| 00 | `docs/m1-00-foundation` | README, workflow, architecture, data model, references, this roadmap | done |
| 01 | `chore/m1-01-scaffold` | backend + frontend skeletons, tooling, dev proxy, "hello" page | done |
| 02 | `feat/m1-02-vault-reader` | scan, frontmatter, normalize (status fallback), example vault, tests | done |
| 03 | `feat/m1-03-api-vault` | `GET /api/vault` → projects + tasks | done |
| 04 | `feat/m1-04-theme-aero` | design tokens, Aero theme, base UI primitives | done |
| 05 | `feat/m1-05-sidebar` | project list: collapse, reorder, tinted background, prefs saved; pinned hues, families, resting neutral | done |
| 06a | `docs/m1-06a-undated-prototype` | prototype: calendar without dates (T4) | done |
| 06 | `feat/m1-06-calendar` | month view, multi-day bars grouped by project; start-only / end-only fades, soft tail; dev example vault with dates | done |
| 06c | `docs/m1-06c-logic-diagrams` | logic diagrams (Mermaid) in `docs/logic/`, rule in WORKFLOW | done |
| 06b | `feat/m1-06b-not-planned` | "not planned yet" side list (done hidden, projects collapsible); optional "last edited" markers, off by default | done |
| 07 | `feat/m1-07-board` | columns by normalized status ("blocked" shown as "On hold"), cards grouped by project, Done closed by default; Calendar/Board switch | done |
| 08 | `docs/m1-08-wrap` | screenshots, docs pass, milestone review (`docs/reviews/m1.md`); docs copied to the vault (`docs_sync`) | done |

Data for the calendar in M1: a dev example vault (with dates) for development.
The real vault has no dates yet (T4, decided 5 dec): the calendar draws only dated
tasks; undated ones wait in the "not planned yet" list; `updated` can show as a
"last edited" marker (toggle). Prototype: `docs/prototypes/undated-calendar.html`.

## Milestone 2: timers (done, 6 dec)
What Lucas sees at the end: several timers at once next to a session timer, started from
anywhere (board, list, sidebar) or with nothing attached, fixed afterwards when needed, and
today's time spent per task and project. Started with a double-click; it notices vault
changes by itself; the time log is backed up. Ready for daily use as a time tracker.
Decisions: vault `decisions/2026-12-05-timebender-foundation.md` items 12, 16, 17, 19–25.
Data: `docs/DATA-MODEL.md`, "Time entries".

| Step | Branch | What | Status |
|---|---|---|---|
| 00 | `docs/m2-00-timers-plan` | this plan; time-entry model in DATA-MODEL; store in ARCHITECTURE | done |
| 01 | `feat/m2-01-time-log` | SQLite event log in `%LOCALAPPDATA%\TimeBender\` (`--data`); events → entries (pure, tests first); `spent` per task / project / day | done |
| 02 | `feat/m2-02-time-api` | API: start (task optional), stop (at a chosen time), attach, note, retime, continue, add past entry, delete, undo; session timer | done |
| 03 | `feat/m2-03-timers-ui` | running timers: several at once, session timer on top, start with nothing attached, calm "running since…", stop with "stopped at…" | done |
| 04 | `feat/m2-04-start-anywhere` | ▶ on board cards, list cards, sidebar task rows; attach a task or project to a running entry | done |
| 05 | `feat/m2-05-today` | today's entries: edit times and note, continue, add a past entry, delete with undo; spent per task and project | done |
| 06 | `chore/m2-06-launcher` | double-click start: one script (build if needed, start, open the page), desktop shortcut | done |
| 06b | `feat/m2-06b-history` | History tab (Lucas, 6 dec): every entry, filtered by week by default (Monday to Sunday), move between weeks, totals per project and task summed over the range; continue from there too. Needs a range endpoint (`GET /api/time/range`). Plus pinned timers (Lucas, 6 dec): pin what you are handling to the strip, one ▶ away, unpin when done; undo moves to the strip | done |
| 07 | `feat/m2-07-vault-refresh` | the vault reloads by itself when notes change: light check picked by Lucas (6 dec), a stamp asked every 5 s while visible and on focus; no watcher, no new dependency | done |
| 08 | `feat/m2-08-backup` | time log backup and export: a copy once a day plus "Back up now", in `<data>\backups` (`--backups` to move it), 14 days kept (Lucas, 6 dec); CSV of a week, a month or everything | done |
| 09 | `docs/m2-09-wrap` | screenshots, docs pass, milestone review (`docs/reviews/m2.md`), docs sync | done |

Later, unless using the app says otherwise (decision 25): keyboard shortcuts (now its own
milestone, below), tags,
weekly reports, estimate vs spent, idle detection.

## Milestone 3: write-back (done, 6 dec)
What Lucas sees at the end: on his real vault, he puts a task on the calendar (drag it from
"not planned yet" onto a day, or pick the dates without dragging), stretches or shrinks it by
its start or end, takes it back off the calendar, and undoes any of it with one click. The
dates are ordinary `start` / `end` properties in the note, visible in Obsidian.
Decisions: vault `decisions/2026-12-05-timebender-foundation.md` items 27–33 (T10–T15).
Data: `docs/DATA-MODEL.md`, "Write-back".

| Step | Branch | What | Status |
|---|---|---|---|
| 00 | `docs/m3-00-writeback-plan` | this plan; DATA-MODEL "Write-back" (rules and why); REFERENCES "Write-back" | done |
| 01 | `feat/m3-01-frontmatter-edit` | pure edit, tests first: set, change or remove the top-level `start:` / `end:` lines, every other byte kept (CRLF, BOM, quoting, order, body); refuse what it can't do safely | done |
| 02 | `feat/m3-02-safe-write` | the write: note revision (hash), "changed since read" check, journal table in `timebender.db` (before/after), temp file + `os.replace`, re-read to confirm, locked file = "try again"; undo only if the note is still what we wrote. Hand test with the note open in Obsidian, result in DATA-MODEL "Write-back" | done |
| 03 | `feat/m3-03-dates-api` | `PUT /api/vault/dates` with `If-Match` (412 when changed; the id in the body, since it holds `/`), undo endpoint, revisions in `GET /api/vault`; TS types + client mirrored | done |
| 04 | `feat/m3-04-date-editor` | the click path (WCAG 2.5.7): set or clear a task's dates from its card or bar, keyboard reachable; "… Undo" in the strip; the vault reloads after a write | done |
| 05 | `feat/m3-05-drag-to-day` | drag a card from "not planned yet" onto a day; a narrow bar shows its name beside it; drop length 1 day or start only, both shown to Lucas (item 35) | done |
| 06 | `feat/m3-06-drag-bar-ends` | drag a bar's start or end, or the whole bar (length kept, item 34); keyboard equivalent on a focused bar | done |
| 06b | `feat/m3-06b-worked-strip` | short bars and live time (item 35; Lucas, 6 dec: bumped up from Later): a "worked" strip under each bar from the time log, growing while its timer runs. Reads the time log only, writes nothing | done |
| 06c | `feat/m3-06c-zoom` | zoom levels: month / 2 weeks / week, a saved view pref; bars, drags and drops keep working at every level (also covers the old "week view" idea); Week / 2 weeks scroll sideways | done |
| 06d | `feat/m3-06d-hour-ruler` | an hour ruler in the week (and a day) view: timer entries as blocks on the hours, growing live while running. Reads only. Lucas picked "inside the task rows"; adds a Day zoom | done |
| 06e | `feat/m3-06e-running-look` | a task with a timer running looks it: a ring round its board card and its calendar bar, "● timer running" on the card, whatever column its note's status says. Display only (inbox T18, option b; item 38) | done |
| 07 | `docs/m3-07-wrap` | screenshots, docs pass, milestone review (`docs/reviews/m3.md`), docs sync | done |

Rules for the whole milestone: only `start` / `end` of `type: card` notes are written;
checks run on scratch copies of the dev vault; Lucas makes the first write to his real vault.
Answered 6 dec (items 34–35): a whole bar can be moved; a dropped task is 1 day or start
only, picked by looking at both in step 05.
Steps 06b–06d (Lucas, 6 dec, item 37) were moved up from Later: they read the time log and
change how the calendar is drawn, but write nothing new to the vault. Step 06e (T18 b,
item 38) is display only too.
Not in this milestone (item 32, T15): estimate, status, `updated:`, a `spent` snapshot
(decision 22).

## Milestone 4: card details (next; sketch below)
Tracked as cards in the vault, `linear/timebender/` (Lucas, 6 dec: TimeBender tracks itself):
parent `tb-m4-card-details`, steps `tb-m4-00-plan` … `tb-m4-04-wrap`. Step 00 turns the sketch into
a table here, as in milestones 1–3.

## Card details (sketch; Lucas, 5 dec: later)
- Click a card (board, list, calendar bar) to see its details: a **pop-up** over the board
  so you don't leave it, and a separate **detail view** (its own page) for a longer look.
- Both show the notes and docs the card references (for example these docs, now synced
  into the vault as notes).
- Needs a decision first: how a card names its docs (e.g. a `docs:` frontmatter list of
  wikilinks, or the wikilinks already in the note body). Options go to Lucas.
- Order: after milestone 3 (Lucas, 6 dec, T10).

## Keyboard shortcuts (sketch; Lucas, 6 dec: a future milestone)
Everything already works from the keyboard (Tab, Enter, Escape); this milestone makes it fast.
- A set of shortcuts for what is done often: switch view (calendar, board, history), month
  back / forward / today, start or stop a timer on the focused task, open its dates, move
  between bars and cards with the arrow keys, toggle "not planned yet".
- One list (a registry) that the handlers, the tooltips and a `?` cheat sheet all read, so
  a shortcut is never undocumented.
- Never while typing in a field. Single-key shortcuts can be turned off or changed
  (WCAG 2.2, 2.1.4 Character Key Shortcuts); none takes a browser or Windows key.
- Needs a choice first: which keys (single letters vs Alt+letter, as the sidebar's
  Alt+↑/↓ already does). Options go to Lucas when the milestone starts.
- Order: after milestone 3 and card details, unless Lucas moves it.

## Later (unordered)
Reorder tasks on the calendar by dragging a bar up or down (Lucas, 6 dec; today the
sidebar does it, with drag and Alt+↑/↓) ·
TimeBender cards for milestones 1–3, after the fact (a chore, low priority; vault card
`tb-chore-retro-cards`) ·
Status write-back (inbox T18 c, item 38; after milestone 3): ▶ on a `todo` task offers to
set `status: in-progress` in its note, with the same journal and Undo as dates; a new write
type, so it needs its own step and checks ·
Favicon (the browser asks for one; 404 today) · neon theme · unify notes to `status:`
· milestone review follow-ups: `docs/reviews/m1.md`, `docs/reviews/m2.md`.
