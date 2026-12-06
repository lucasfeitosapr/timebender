# Start anywhere and attach

Source: `frontend/src/lib/features/timers/TaskTimer.svelte` (▶ / ■ on a task),
`features/timers/Timers.svelte` ("Attach…" / "Change…"), `lib/domain/attach.ts`
(`runningFor`, `runningOnProject`, `attachGroups`, `choiceOf`, `bodyOf`), `lib/state/timers.svelte.ts`
(`startOnTask`, `startOnProject`, `attachTimer`). Server side: [time API](time-api.md).

## ▶ on a task (board cards, "not planned yet" cards, sidebar task rows) or a project (sidebar project rows)
```mermaid
flowchart TD
  B[The button on a task or a project] --> R{A running timer on it?<br/>runningFor: on this task<br/>runningOnProject: on the project alone}
  R -- no --> P[▶, shown on hover or keyboard focus]
  P -- click --> S[startOnTask or startOnProject:<br/>POST /entries with the task or the project]
  R -- yes --> Q[■, always shown]
  Q -- click --> T[stopTimer on the newest one]
  S --> L[loadTimers: the strip and every button update]
  T --> L
```
Starting twice on the same task is allowed by the rules; the button then stops the newest.
A project row's ■ is only for time on the project alone: a timer on one of its tasks shows
on that task's own button.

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
