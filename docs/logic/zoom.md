# Calendar zoom

Source: `frontend/src/lib/domain/zoom.ts` (`zoomWindow`, `moveAnchor`, `zoomAnchor`,
`windowLabel`, `nearEnd`, `visibleDays`, `drawnRange`, `nearDrawnEdge`, `stepFrom`; tested),
`lib/domain/dates.ts` (`rangeDays`), `lib/state/calendar.svelte.ts` (anchor day,
`visibleFirst`, `jump`, `moveCalendar`, `setZoom`, `calendarLabel`), `App.svelte` (Zoom
buttons, ‹ ›, the label; the `.layout` scroll area), `lib/features/calendar/Calendar.svelte`
(drawing and scrolling). Rules in words: `docs/DATA-MODEL.md`, "Zoom". Milestone 3, step 06c
(item 37).

```mermaid
flowchart TD
  P[Saved view pref: Month · 2 weeks · Week] --> Q{Month?}
  A[Anchor day: today when the page opens, not saved] --> Q
  Q -- yes --> M[zoomWindow: 1st to last of that month<br/>fits the screen, no sideways scroll]
  Q -- week / 2 weeks --> S[One screen = 7 / 14 days<br/>drawnRange: 6 screens, the anchor's Monday 2 screens in]
  S --> SC[The .layout area scrolls both ways<br/>project list pinned left, day header pinned on top]
  SC --> SF[On scroll: visibleFirst = first day on screen → the label]
  SF --> E{Within half a screen of the drawn edge?}
  E -- yes --> R[Draw 6 screens around it again,<br/>keep the same day at the left]
  E -- no --> SC
  W[Width changes: window, a panel] --> KW[Keep the same day at the left]
  N[‹ / ›] --> ST[stepFrom what is on screen: next Monday / this or last Monday<br/>month: moveAnchor]
  T[Today] --> A
  ST --> J[jump: scroll there, smoothly when already drawn]
  Z[Another zoom picked] --> ZA[zoomAnchor: today if it was on screen,<br/>else the first day on screen]
  ZA --> J
  J --> SC
```

Bars, tails, drags, drops and worked strips work on whatever run of days is drawn.
