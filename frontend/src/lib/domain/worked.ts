// The "worked" strip under a calendar bar (milestone 3, step 06b; item 35): the days with
// logged time for a task, today's piece growing while its timer runs. Display only: never
// written to a note. Pure (worked.test.ts). Diagram: docs/logic/worked-strip.md
import type { Entry } from "../api/types";
import type { DayWindow } from "./bars";
import { toDay, todayIso } from "./dates";
import { formatDuration } from "./timers";

/** A day with this much time fills its whole column; less fills part of it. */
export const FULL_DAY_SECONDS = 4 * 3600;

export interface WorkedCell {
  /** Window-relative column, like bars.ts. */
  col: number;
  seconds: number;
  /** A running timer adds to this day. */
  running: boolean;
}

/**
 * Seconds per task per local day, from the entries: split at midnight, running ones counted
 * up to `nowMs`, only days inside the window. Task entries with a task only.
 */
export function workedCells(
  entries: readonly Entry[],
  nowMs: number,
  w: DayWindow,
): Map<string, WorkedCell[]> {
  const byTask = new Map<string, Map<number, WorkedCell>>();
  for (const e of entries) {
    if (e.kind !== "task" || !e.task_id) continue;
    let from = Date.parse(e.start);
    const running = e.stop === null;
    const to = running ? nowMs : Date.parse(e.stop as string);
    while (from < to) {
      const d = new Date(from);
      const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const upTo = Math.min(to, midnight);
      const day = toDay(todayIso(d));
      if (day !== null && day >= w.first && day <= w.last) {
        const col = day - w.first;
        let cells = byTask.get(e.task_id);
        if (!cells) byTask.set(e.task_id, (cells = new Map()));
        const cell = cells.get(col) ?? { col, seconds: 0, running: false };
        cell.seconds += Math.round((upTo - from) / 1000);
        cell.running ||= running;
        cells.set(col, cell);
      }
      from = upTo;
    }
  }
  return new Map(
    [...byTask].map(([id, cells]) => [id, [...cells.values()].sort((a, b) => a.col - b.col)]),
  );
}

/** Share of its day column a piece fills: 0–1. */
export function cellFill(seconds: number): number {
  return Math.min(1, Math.max(0, seconds / FULL_DAY_SECONDS));
}

/** "worked 1 h 30 min on 2 days this month" (or this week…), for the bar's label; "" when nothing. */
export function workedSummary(cells: readonly WorkedCell[], period = "this month"): string {
  if (cells.length === 0) return "";
  const total = cells.reduce((s, c) => s + c.seconds, 0);
  const days = `${cells.length} day${cells.length === 1 ? "" : "s"}`;
  const live = cells.some((c) => c.running) ? ", a timer running" : "";
  return `worked ${formatDuration(total)} on ${days} ${period}${live}`;
}
