# Calendar zoom

Source: `frontend/src/lib/domain/zoom.ts` (`zoomWindow`, `moveAnchor`, `zoomAnchor`,
`windowLabel`, `nearEnd`; tested), `lib/domain/dates.ts` (`rangeDays`),
`lib/state/calendar.svelte.ts` (the anchor day, `moveCalendar`, `setZoom`), `App.svelte` (the
Zoom buttons, ‹ ›, the label), `lib/features/calendar/Calendar.svelte`. Rules in words:
`docs/DATA-MODEL.md`, "Zoom". Milestone 3, step 06c (item 37).

```mermaid
flowchart TD
  P[Saved view pref: Month · 2 weeks · Week] --> W[zoomWindow around the anchor day]
  A[Anchor day: today when the page opens, not saved] --> W
  W -- month --> M[1st to last day of that month]
  W -- week --> K[Monday to Sunday holding it]
  W -- 2 weeks --> K2[that week and the next]
  M --> D[rangeDays: the columns]
  K --> D
  K2 --> D
  D --> C[Bars, tails, drags, drops, worked strips:<br/>all work on any run of days]
  N[‹ / ›] --> MA[moveAnchor: a month, a week or two weeks]
  MA --> W
  T[Today] --> A
  Z[Another zoom picked] --> ZA[zoomAnchor: today if it was in view,<br/>else the first day that was in view]
  ZA --> P
```
