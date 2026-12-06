// The hour ruler (milestone 3, step 06d; item 35, Lucas picked "inside the task rows"):
// in Week and Day zoom, timer entries are drawn as blocks at their real hours under each
// task's bar, the running one growing. Display only. Pure (hours.test.ts).
// Diagram: docs/logic/hour-ruler.md
import type { Entry } from "../api/types";
import type { DayWindow } from "./bars";
import { toDay, todayIso } from "./dates";
import { formatDuration } from "./timers";
import type { Zoom } from "./zoom";

/** Zooms wide enough to show hours inside a day. */
export function isHourly(zoom: Zoom): boolean {
  return zoom === "week" || zoom === "day";
}

/** A faint line every `every` hours; numbers at `labels`. */
export function hourTicks(zoom: Zoom): { every: number; labels: number[] } {
  return zoom === "day"
    ? { every: 1, labels: [0, 3, 6, 9, 12, 15, 18, 21] }
    : { every: 6, labels: [0, 6, 12, 18] };
}

const midnightOf = (ms: number): number => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
const nextMidnight = (ms: number): number => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};

/** How far into its local day `ms` is: 0 at midnight, 0.5 at noon (23 / 25 h days too). */
export function dayFraction(ms: number): number {
  const start = midnightOf(ms);
  return (ms - start) / (nextMidnight(ms) - start);
}

export interface WorkedBlock {
  /** Window columns, fractional: 1.375 = the 2nd day at 09:00. */
  from: number;
  to: number;
  /** The piece's own instants (an entry crossing midnight is two pieces). */
  start: number;
  stop: number;
  running: boolean;
}

/** Each task entry as blocks per local day inside the window; running ones up to `nowMs`. */
export function workedBlocks(
  entries: readonly Entry[],
  nowMs: number,
  w: DayWindow,
): Map<string, WorkedBlock[]> {
  const out = new Map<string, WorkedBlock[]>();
  for (const e of entries) {
    if (e.kind !== "task" || !e.task_id) continue;
    const running = e.stop === null;
    let from = Date.parse(e.start);
    const to = running ? nowMs : Date.parse(e.stop as string);
    while (from < to) {
      const upTo = Math.min(to, nextMidnight(from));
      const day = toDay(todayIso(new Date(from)));
      if (day !== null && day >= w.first && day <= w.last) {
        const col = day - w.first;
        const list = out.get(e.task_id) ?? [];
        list.push({
          from: col + dayFraction(from),
          to: upTo === nextMidnight(from) ? col + 1 : col + dayFraction(upTo),
          start: from,
          stop: upTo,
          running: running && upTo === to,
        });
        out.set(e.task_id, list);
      }
      from = upTo;
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.from - b.from);
  return out;
}

const pad = (n: number): string => String(n).padStart(2, "0");
const clock = (ms: number): string => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** "Tue 8 Dec, 09:05–11:35 · 2 h 30 min"; a running one ends "–now". */
export function blockLabel(b: WorkedBlock): string {
  const day = new Date(b.start).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const end = b.running ? "now" : clock(b.stop);
  return `${day.replace(",", "")}, ${clock(b.start)}–${end} · ${formatDuration((b.stop - b.start) / 1000)}`;
}
