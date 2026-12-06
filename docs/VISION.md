# Vision

## What
A personal tool that turns the Obsidian vault into a project and time view:
calendar, board and timers. The vault stays the source of the work; TimeBender is a lens over it.

## For whom
One person: Lucas, on his personal notebook. No multi-user, no sync, no accounts.
It serves every project in the vault; Alignerr is one of them, not the shape of the tool.

## Why
- Several tasks run in parallel (e.g. Alignerr tasks), each needs its own timer,
  while an outer timer (Hubstaff) keeps running. Toggl-style tools allow one timer at a time.
- Projects and tasks already live in the vault as Markdown. A second database would drift.

## Design principles

### 1. PDA-friendly time (accepted, Lucas, 5 dec)
Dates are a map, not a contract. Tracking is information, never pressure.
- No "overdue", "late", "due" or "deadline" wording. Planned dates are a **horizon**.
- No red alarms, countdowns, streaks, badges or notifications.
- When work runs past its planned end, the bar keeps growing as a soft, lighter tail.
  It shows what happened; it does not judge it.
- A task with only a start fades out to the right; one with only an end fades in.
  Tasks with no dates wait in a "not planned yet" list: a pool, not a backlog.
- Estimate vs time spent is a neutral comparison, shown only when asked for.
- Dates can be hidden entirely (a view toggle).
- Starting a timer is one click and asks for nothing.

### 2. Local-first
Data is local files Lucas owns. Works offline. Fast, no spinners.
See REFERENCES: Ink & Switch, "Local-first software".

### 3. The vault is the source of truth for tasks
TimeBender reads Markdown frontmatter. It writes back only what Lucas approved: a card's
`start` / `end`, when he asks, journaled and undoable (ADR 0001; DATA-MODEL, "Write-back").
Its own state (timers, view prefs, the write journal) lives outside the vault.

### 4. Built to last, slowly
Few, well-chosen pieces. Each step is planned, small, documented and reviewed.
Polish in the visuals is a feature, not a later chore.

## Non-goals (for now)
Collaboration, mobile, cloud sync, reminders, invoicing, reports for other people.
