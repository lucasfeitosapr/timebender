# Roadmap

Small steps, one branch each. Status: `todo` · `in-progress` · `review` · `done`.

## Milestone 1: read-only calendar + board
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
| 04 | `feat/m1-04-theme-aero` | design tokens, Aero theme, base UI primitives | review |
| 05 | `feat/m1-05-sidebar` | project list: collapse, reorder, tinted background, prefs saved | todo |
| 06 | `feat/m1-06-calendar` | month view, multi-day bars grouped by project | todo |
| 07 | `feat/m1-07-board` | columns by normalized status | todo |
| 08 | `docs/m1-08-wrap` | screenshots, docs pass, milestone review | todo |

Data for the calendar in M1: the example vault (with dates) for development.
How the real vault shows up without dates is an open question (vault inbox).

## Milestone 2: timers (sketch)
- Several timers at once, each on a task. Start/stop in one click.
- Totals per task and per project; `tracked` computed from a local log.
- Storage design decided before coding (vault inbox).

## Later (unordered)
Favicon (the browser asks for one; 404 today) · drag start/end (needs write-back decision) · neon theme · week view · unify notes to `status:`
· estimate vs tracked view · an outer "session" timer next to task timers.
