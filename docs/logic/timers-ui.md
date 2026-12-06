# Timers UI

Source: `frontend/src/lib/features/timers/Timers.svelte` (the strip),
`lib/state/timers.svelte.ts` (loads and acts through the time API), `lib/domain/timers.ts`
(labels, durations, `stopAt`). Server side: [time API](time-api.md).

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
  Y --> B{Before the entry started?}
  B -- yes --> E2[That's before it started, at ...]
  B -- no --> OK[Send it: POST .../stop with at]
```
Nothing is sent until the time passes these checks; the server checks again.
