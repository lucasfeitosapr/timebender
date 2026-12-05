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
| 04 | `feat/m1-04-theme-aero` | design tokens, Aero theme, base UI primitives | done |
| 05 | `feat/m1-05-sidebar` | project list: collapse, reorder, tinted background, prefs saved; pinned hues, families, resting neutral | done |
| 06a | `docs/m1-06a-undated-prototype` | prototype: calendar without dates (T4) | done |
| 06 | `feat/m1-06-calendar` | month view, multi-day bars grouped by project; start-only / end-only fades, soft tail; dev example vault with dates | done |
| 06c | `docs/m1-06c-logic-diagrams` | logic diagrams (Mermaid) in `docs/logic/`, rule in WORKFLOW | done |
| 06b | `feat/m1-06b-not-planned` | "not planned yet" side list (done hidden, projects collapsible); optional "last edited" markers, off by default | done |
| 07 | `feat/m1-07-board` | columns by normalized status ("blocked" shown as "On hold"), cards grouped by project, Done closed by default; Calendar/Board switch | review |
| 08 | `docs/m1-08-wrap` | screenshots, docs pass, milestone review | todo |

Data for the calendar in M1: a dev example vault (with dates) for development.
The real vault has no dates yet (T4, decided 5 dec): the calendar draws only dated
tasks; undated ones wait in the "not planned yet" list; `updated` can show as a
"last edited" marker (toggle). Prototype: `docs/prototypes/undated-calendar.html`.

## Milestone 2: timers (sketch)
- Several timers at once, each on a task. Start/stop in one click.
- Totals per task and per project; `tracked` computed from a local log.
- Storage design decided before coding (vault inbox).

## Later (unordered)
Favicon (the browser asks for one; 404 today) · drag start/end (needs write-back decision) · neon theme · week view · unify notes to `status:`
· drag a card from "not planned yet" onto a day (needs write-back) · estimate vs tracked view · an outer "session" timer next to task timers.
