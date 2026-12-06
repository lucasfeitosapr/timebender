# Workflow

How every contributor (Lucas, any Claude instance, any agent) works here.
If something here conflicts with a habit, this file wins. Change it on a `docs/` branch.

## 1. Where things live
| What | Where |
|---|---|
| How the code works | this repo, `docs/` |
| Project state, decisions, open questions, session handoffs | vault: `projects/timeline-tool.md`, `decisions/`, `inbox.md`, `sessions/` |
| TimeBender's own work as cards (from milestone 4) | vault `linear/timebender/`, shown in TimeBender itself |
| Questions for Lucas | vault `inbox.md` only |
| Read-only copies of these docs, for Obsidian (and later for cards to link to) | vault `projects/timebender/`, written by `python -m timebender.docs_sync` |

## 2. A step, start to end
1. **Pick** the next step in `ROADMAP.md`. One step = one branch.
2. **Check state** before changing anything: clean tree, on `main`, nothing unexpected.
   Say what a command will change and its side effects before running it.
3. **Branch**: `git switch -c <type>/<step-id>-<slug>`
   (types: `feat` `fix` `refactor` `docs` `chore` `test`). Example: `feat/m1-02-vault-reader`.
4. **Plan in the branch**: if the step needs a real choice, stop and put options in the inbox.
5. **Test first** for pure code (`domain`, `vault`): failing test → code → green.
6. **Commit** small, in Conventional Commits form: `feat(vault): parse card frontmatter`.
7. **Document as you go**: update the doc the step touched (DATA-MODEL, ARCHITECTURE, …)
   in the same branch. Add any new source to REFERENCES with one line on why.
   **Logic diagrams:** a step that adds or changes logic adds or updates its Mermaid
   diagram in `docs/logic/` (what the code intends, in plain words; rules and granularity
   in `docs/logic/README.md`).
8. **Hand off**: a short vault session note (done / next / gotchas). Mark the step in ROADMAP.
9. **Lucas reviews.** After his OK: `git switch main && git merge --no-ff <branch>`.
   Lucas pushes.
   Then, if the step touched `docs/` or `README.md`, refresh the vault copies from `main`:
   `python -m timebender.docs_sync --vault <vault>` (in `backend/`, `--dry-run` first to see
   what changes). Edit docs in the repo only: the sync overwrites the copies.

## 3. Rules
- Never commit on `main` (a local pre-commit hook blocks it).
  Exception: the empty root commit that created the repo.
- The app writes to the vault only as DATA-MODEL "Write-back" says (milestone 3, approved 6 dec): a card's
  `start` / `end`, when Lucas asks, journaled. Anything more needs a new decision.
  Approved writes by Claude (by hand or by tool): session handoffs and project notes, docs
  copies via `docs_sync` (both 5 dec), questions in the inbox, TimeBender's own cards in
  `linear/timebender/` (6 dec: text and `status`; their dates are set in the app).
  During development, writes are tested on scratch copies of the dev vault, never on the real vault.
- New dependency = a line in ARCHITECTURE (what, why) and Lucas's OK.
- Real choices: give options, recommend one, let Lucas pick. "I like this" from Lucas = accepted.
- Wording in the UI follows VISION principle 1 (no deadline language).
- Messages to Lucas: short, numbered steps, small paragraphs.

## 4. Git gotchas (Claude's device VM)
- Ask for delete permission on the workspace folder before git commands, or lock files stay behind.
- Commit as `-c user.name=lucasfeitosapr -c user.email=lucasfeitosapr@gmail.com`.
- Pushing from the VM is blocked: Lucas pushes.
- Do not run `npm install` from the VM into this folder: it would put Linux binaries in
  Lucas's Windows `node_modules`. Run frontend tests in the cloud workspace or on Windows.

## 5. Definition of done (per step)
- Tests green (pytest / Vitest), lint clean.
- Docs touched by the step are updated, logic diagrams included.
- After merge: vault docs copies refreshed (`docs_sync`) when docs changed.
- Vault handoff written; ROADMAP updated.
- Lucas has seen it working (or a screenshot) and said OK.
