# Agent entry point

You are working on TimeBender, Lucas's personal tool. Before any change:

1. Read `docs/WORKFLOW.md` fully. It is binding.
2. Read the doc that matches your task (`ARCHITECTURE`, `DATA-MODEL`, `ROADMAP`).
3. Project state, decisions and open questions live in Lucas's Obsidian vault
   (`claude-vault`): read its `START.md`, then `projects/timeline-tool.md`.

Hard rules (details in WORKFLOW):
- Never commit on `main`. One branch per roadmap step.
- The vault: the app writes only card dates (DATA-MODEL "Write-back"); Claude writes only the notes
  WORKFLOW §3 lists, and never tests writes on the real vault.
- Check current state before any command that changes something; name side effects.
- Real choices go to Lucas as options. Do not decide them silently.
