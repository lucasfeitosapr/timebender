# Running look

Source: `runningTaskIds` in `frontend/src/lib/domain/attach.ts`; used by
`features/board/Board.svelte` (cards) and `features/calendar/Calendar.svelte` →
`ui/ProjectBar.svelte` (bars). Step 06e, inbox T18 option b (Lucas, 6 dec; item 38).

## Which cards and bars look "running"
```mermaid
flowchart TD
  R[Running entries from the timers state<br/>refreshed after every start / stop and on focus] --> F{Each entry:<br/>has a task_id and no stop?}
  F -- no: project alone, session, stopped --> X[Marks nothing]
  F -- yes --> S[Its task id goes in the set<br/>once, however many timers run on it]
  S --> C[Board: ring round the card<br/>and '● timer running', in its own column]
  S --> B[Calendar: ring round the bar, slow breath<br/>no breath with reduced motion]
  B --> L{Is today's worked piece<br/>on screen, already saying 'running'?}
  L -- no --> A[Bar label adds 'a timer running']
  L -- yes --> K[Label left as it is]
```
Display only: the note's `status:` is not touched; the column stays what the note says.
Writing the status is a later step (T18 c).
