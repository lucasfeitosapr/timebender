# Logic diagrams

Mermaid flowcharts that say **what the code intends**, in plain words, so the logic can be
read without reading the code. They render on GitHub and in Obsidian.

What they are for (Lucas, 5 dec): coming back when we forget how something works, analysing
the ground before a new feature, and keeping track of what happens under the hood without
reading only the code.

## Granularity
| Level | One diagram for | Example |
|---|---|---|
| 1. Overview | the whole app: where data comes from and where it goes | [overview](overview.md) |
| 2. Module | each module with real decisions (`vault/`, `domain/*`, `state/*`) | [sidebar colors](sidebar-colors.md) |
| 3. Function | only a function with several branches worth seeing on their own | `pinColors` inside sidebar colors |

Not diagrammed: markup, styling, one-line helpers, plain data holders.

## Rules
1. **Intention, not code.** Decision nodes are questions in plain words ("Has a start and an
   end?"), not expressions. A reader should be able to check the code against the diagram.
2. **Name the real functions** in the boxes where it helps (`layoutTask`), so `grep` finds them.
3. **Each file starts with `Source:`**, listing the files it describes.
4. **Updated in the same branch as the code** (WORKFLOW step 7). A logic change without a
   diagram update is not done.
5. Keep each diagram small enough to read on one screen; split rather than shrink.
6. `flowchart TD` for decisions, `sequenceDiagram` for who-calls-whom over time.

## Index
- [overview](overview.md): vault → backend → API → frontend state → views
- [vault reader](vault-reader.md): `scan_vault`, status fallback, dates and issues
- [sidebar colors](sidebar-colors.md): order, pinned hues, families, resting
- [calendar bars](calendar-bars.md): `layoutTask`, fades, soft tail, clipping
- [not planned yet](not-planned.md): undated tasks in the side list, "last edited" markers, saved view
- [board](board.md): `boardColumns`, "On hold", Done closed by default, collapsible groups
- [docs sync](docs-sync.md): repo docs → read-only copies in the vault, what it never touches
- [time log](time-log.md): `TimeLog.append`, the rules in `apply`, what `spent` counts
- [time API](time-api.md): how a request becomes an event, start / past entry / continue, one local day
- [timers UI](timers-ui.md): the timers strip, its calm clock, "Started at…" (`startAt`), "Stopped at…" (`stopAt`)
- [start anywhere](start-anywhere.md): ▶ / ■ on cards and sidebar rows, the "Attach…" picker
- [launcher](launcher.md): `TimeBender.cmd` → build if needed, start once, open the page
- [today](today.md): the Today panel, live totals, editing an entry, continue, delete and undo, a past entry
- [vault refresh](vault-refresh.md): the vault stamp, the page reloading by itself when notes change
- [backups and export](backup-export.md): the daily copy of the time log, "Back up now", CSV export
- [date edit](date-edit.md): `set_dates`, changing only a note's `start:` / `end:` lines, what is refused
- [safe write](safe-write.md): `write_dates` / `undo_write`, revision check, journal, temp file + `os.replace`
- [dates API](dates-api.md): `PUT /api/vault/dates` with If-Match, undo, where a task's `rev` comes from
- [date editor](date-editor.md): the click path to a task's dates, the strip's Undo, a refusal and its retry
- [drag onto a day](drag-to-day.md): a not-planned card dropped on the calendar, one day or start only
- [drag a bar](drag-bar.md): a bar's start, end or the whole bar by pointer or keyboard, preview then one write
- [worked strip](worked-strip.md): logged time per day under each calendar bar, growing while a timer runs
- [hour ruler](hour-ruler.md): Week and Day show hours; timer entries as blocks at their real times, the now line
- [running look](running-look.md): a task with a timer running gets a ring on its card and bar (display only, T18 b)
- [zoom](zoom.md): the calendar as a month, two weeks or a week; what ‹ › and Today move
- [history](history.md): the History tab (week or month, project filter, per-day bars), `/range`, pinned timers in the strip
