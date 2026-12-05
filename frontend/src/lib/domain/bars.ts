// Where a task's bar (and soft tail) sits in a window of days. Pure (bars.test.ts).
// Drawing rules: docs/VISION.md principle 1 and docs/prototypes/undated-calendar.html.
//   full       start and end known
//   open-end   start only: runs to today (at least OPEN_SPAN days) and fades out
//   open-start end only: OPEN_SPAN days leading in, fading in
//   tail       not done and the end is behind today: a soft stretch up to today
import type { Status, Task } from "../api/types";
import { toDay } from "./dates";

/** Days drawn for a bar whose start or end is unknown. */
export const OPEN_SPAN = 4;

export type BarShape = "full" | "open-end" | "open-start";

/** Columns are window-relative and inclusive: 0 = the window's first day. */
export interface BarLayout {
  from: number;
  to: number;
  shape: BarShape;
  /** The span continues before / after the window. */
  clipStart: boolean;
  clipEnd: boolean;
}

export interface TailLayout {
  from: number;
  to: number;
}

export interface TaskLayout {
  bar: BarLayout | null;
  tail: TailLayout | null;
}

/** Inclusive range of day numbers. */
export interface DayWindow {
  first: number;
  last: number;
}

type Dated = Pick<Task, "start" | "end"> & { status: Status };

function clip(s: number, e: number, w: DayWindow): [number, number] | null {
  if (e < w.first || s > w.last) return null;
  return [Math.max(s, w.first) - w.first, Math.min(e, w.last) - w.first];
}

export function layoutTask(task: Dated, w: DayWindow, today: number): TaskLayout | null {
  const start = toDay(task.start);
  let end = toDay(task.end);
  if (start !== null && end !== null && end < start) end = null; // backend reports this
  if (start === null && end === null) return null;

  let s: number;
  let e: number;
  let shape: BarShape;
  if (start !== null && end !== null) {
    [s, e, shape] = [start, end, "full"];
  } else if (start !== null) {
    [s, e, shape] = [start, Math.max(today, start + OPEN_SPAN - 1), "open-end"];
  } else {
    const known = end as number;
    [s, e, shape] = [known - OPEN_SPAN + 1, known, "open-start"];
  }

  const span = clip(s, e, w);
  const bar: BarLayout | null = span
    ? { from: span[0], to: span[1], shape, clipStart: s < w.first, clipEnd: e > w.last }
    : null;

  let tail: TailLayout | null = null;
  if (end !== null && task.status !== "done" && end < today) {
    const t = clip(end + 1, today, w);
    if (t) tail = { from: t[0], to: t[1] };
  }

  return bar || tail ? { bar, tail } : null;
}
