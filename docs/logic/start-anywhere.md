# Start anywhere and attach

Source: `frontend/src/lib/features/timers/TaskTimer.svelte` (▶ / ■ on a task),
`features/timers/Timers.svelte` ("Attach…" / "Change…"), `lib/domain/attach.ts`
(`runningFor`, `attachGroups`, `choiceOf`, `bodyOf`), `lib/state/timers.svelte.ts`
(`startOnTask`, `attachTimer`). Server side: [time API](time-api.md).

## ▶ on a task (board cards, "not planned yet" cards, sidebar rows)
```mermaid
flowchart TD
  B[The task's button] --> R{runningFor: a running timer<br/>on this task?}
  R -- no --> P[▶, shown on hover or keyboard focus]
  P -- click --> S[startOnTask: POST /entries with the task]
  R -- yes --> Q[■, always shown]
  Q -- click --> T[stopTimer on the newest one]
  S --> L[loadTimers: the strip and every button update]
  T --> L
```
Starting twice on the same task is allowed by the rules; the button then stops the newest.

## "Attach…" on a running timer
```mermaid
flowchart TD
  O[Attach… or Change…<br/>task timers only, never the session] --> G[attachGroups: projects in sidebar order]
  G --> G1[each project: Just the project,<br/>then its open tasks]
  G --> G2[the attached task stays listed<br/>even when done]
  G --> G3[tasks with no project last]
  G1 --> C[Pick one]
  G2 --> C
  G3 --> C
  C --> V{bodyOf the choice}
  V -- a task --> AT[task_id: the server takes<br/>its title and project from the vault]
  V -- a project --> AP[project only]
  V -- nothing --> AN[empty body: detach]
  AT --> POST[POST /entries/id/attach, then loadTimers]
  AP --> POST
  AN --> POST
```
