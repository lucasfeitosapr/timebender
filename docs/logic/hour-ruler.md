# Hour ruler

Source: `frontend/src/lib/domain/hours.ts` (`isHourly`, `hourTicks`, `dayFraction`,
`workedBlocks`, `blockLabel`; tested), `lib/domain/zoom.ts` (the Day zoom),
`lib/features/calendar/Calendar.svelte` (ticks in the header, hour lines, blocks, the now
line). The data: the same month-or-wider time range as the [worked strip](worked-strip.md).
Rules in words: `docs/DATA-MODEL.md`, "Hour ruler". Milestone 3, step 06d (item 35; Lucas
picked "inside the task rows").

```mermaid
flowchart TD
  Z{Zoom} -- Month / 2 weeks --> S[Worked strip: a fill per day]
  Z -- Week / Day --> H[Hour ruler]
  H --> T[Header: each day's hours<br/>week: 0 6 12 18 · day: every 3 h, a line each hour]
  H --> B[workedBlocks: each task entry, split at local midnight<br/>from / to = day column + dayFraction]
  N[timers.now ticks every 15 s] --> B
  N --> L[Now line at the current time<br/>instead of mid-day]
  B --> R{Running?}
  R -- yes --> G[Today's colour, glowing, ends at now: grows]
  R -- no --> P[Project colour; hover: Tue 8 Dec, 09:05–11:35 · 2 h 30 min]
```

Display only: nothing here writes to a note or to the time log.
