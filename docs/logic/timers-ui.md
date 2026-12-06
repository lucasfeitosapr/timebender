# Timers UI

Source: `frontend/src/lib/features/timers/Timers.svelte` (the strip),
`lib/state/timers.svelte.ts` (loads and acts through the time API), `lib/domain/timers.ts`
(labels, durations, `stopAt`, `startAt`). Server side: [time API](time-api.md).

## What the strip shows, and when it updates
```mermaid
sequenceDiagram
  participant T as Timers strip
  participant S as timers state
  participant API as time API
  T->>S: on open: loadTimers
  S->>API: GET /day (today, the browser's offset)
  API-->>S: running entries + server's now
  S->>S: clock offset = server now − local now
  T->>T: splitRunning: session first, then timers oldest first
  loop every 15 s
    T->>S: tick (local clock moves, no request)
    T->>T: "since 09:14 · 1 h 5 min" from the start and the offset clock
  end
  T->>S: back to the window: loadTimers again
  T->>S: Start / Stop / Stopped at…
  S->>API: POST, then loadTimers
  API-->>S: refused? the server's reason, shown under the strip
```

## "Stopped at…": a clock time becomes an instant (`stopAt`)
```mermaid
flowchart TD
  I[Typed time, e.g. 17:30] --> F{A real clock time?}
  F -- no --> E1[Pick a time like 17:30.]
  F -- yes --> T[That time today, on the person's clock]
  T --> A{Later than now?<br/>a minute of slack}
  A -- yes --> Y[Take yesterday's:<br/>a timer left overnight]
  A -- no --> B
  Y --> Y2{Yesterday's is before the start too?}
  Y2 -- yes --> E3[HH:MM hasn't come yet, it's now ...<br/>Lucas, 6 dec: not 'before it started']
  Y2 -- no --> B
  B{Before the entry started?}
  B -- yes --> E2[That's before it started, at ...]
  B -- no --> OK[Send it: POST .../stop with at]
```
Nothing is sent until the time passes these checks; the server checks again.

## "Started at…": move a running timer's start (`startAt`)
Lucas, 6 dec: for a timer started late (or early). The field opens on the current start.
```mermaid
flowchart TD
  I[Typed time, e.g. 09:00] --> F{A real clock time?}
  F -- no --> E1[Pick a time like 09:00.]
  F -- yes --> T[That time today, on the person's clock]
  T --> A{Later than now?<br/>a minute of slack}
  A -- no --> S
  A -- yes --> D{Did the timer start today?}
  D -- yes --> E2[HH:MM hasn't come yet, it's now ...]
  D -- no --> Y[Take yesterday's:<br/>running since before today]
  Y --> S{Same minute as the current start?}
  S -- yes --> N[Nothing to send; the field closes]
  S -- no --> OK[Send it: POST .../retime with start only]
```
Earlier or later both work, up to now. The server checks again (no future times).
