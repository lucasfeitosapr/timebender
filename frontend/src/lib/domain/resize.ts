// Changing a bar on the calendar (milestone 3, step 06): drag its start, its end, or the
// whole bar (item 34), or do the same from the keyboard on a focused bar. Pure
// (resize.test.ts). Diagram: docs/logic/drag-bar.md
import type { IsoDate, Task } from "../api/types";
import { OPEN_SPAN } from "./bars";
import { fromDay, toDay } from "./dates";

export type DragMode = "move" | "start" | "end";

type Dates = Pick<Task, "start" | "end">;

/** The days a bar covers as drawn (bars.ts), not clipped to the month: absolute days. */
export function shownSpan(t: Dates, today: number): { from: number; to: number } | null {
  const start = toDay(t.start);
  let end = toDay(t.end);
  if (start !== null && end !== null && end < start) end = null; // drawn as start only
  if (start !== null && end !== null) return { from: start, to: end };
  if (start !== null) return { from: start, to: Math.max(today, start + OPEN_SPAN - 1) };
  if (end !== null) return { from: end - OPEN_SPAN + 1, to: end };
  return null;
}

/**
 * The dates after moving by `delta` days. A missing date stays missing when the whole bar
 * moves; dragging a faded side gives it a date (from where it is drawn). The start never
 * passes the end: one day is the shortest. null: nothing changes.
 */
export function dragDates(
  t: Dates,
  today: number,
  mode: DragMode,
  delta: number,
): { start: IsoDate | null; end: IsoDate | null } | null {
  const shown = shownSpan(t, today);
  if (!shown || delta === 0) return null;
  const start = toDay(t.start);
  const end = toDay(t.end);
  let next: { start: IsoDate | null; end: IsoDate | null };
  if (mode === "move") {
    next = {
      start: start === null ? null : fromDay(start + delta),
      end: end === null ? null : fromDay(end + delta),
    };
  } else if (mode === "start") {
    const s = end === null ? shown.from + delta : Math.min(shown.from + delta, end);
    next = { start: fromDay(s), end: t.end };
  } else {
    const e = start === null ? shown.to + delta : Math.max(shown.to + delta, start);
    next = { start: t.start, end: fromDay(e) };
  }
  return next.start === t.start && next.end === t.end ? null : next;
}

/** Whole days for a pointer distance, to the nearest day. */
export function dayDelta(dx: number, colPx: number): number {
  if (colPx <= 0) return 0;
  return Math.round(dx / colPx) || 0;
}

/**
 * The keyboard way (WCAG 2.5.7): ← / → move the bar a day, with Shift its end, with Ctrl
 * its start. Other keys are not ours. (The keyboard shortcuts milestone may remap these.)
 */
export function keyStep(
  key: string,
  shift: boolean,
  ctrl: boolean,
): { mode: DragMode; delta: number } | null {
  const delta = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (delta === 0 || (shift && ctrl)) return null;
  return { mode: shift ? "end" : ctrl ? "start" : "move", delta };
}
