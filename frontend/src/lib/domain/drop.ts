// Drag onto a day (milestone 3, step 05) and the name beside a narrow bar (item 35).
// Pure (drop.test.ts). Diagram: docs/logic/drag-to-day.md
import type { IsoDate } from "../api/types";

/** How long a task dropped on a day is: that one day, or a start only (no end yet). */
export type DropLength = "day" | "start";

/** The day column under a pointer `x` px from the calendar's left edge; clamped. */
export function colAt(x: number, width: number, days: number): number | null {
  if (width <= 0 || days <= 0) return null;
  return Math.min(days - 1, Math.max(0, Math.floor((x / width) * days)));
}

export function dropDates(
  day: IsoDate,
  length: DropLength,
): { start: IsoDate; end: IsoDate | null } {
  return { start: day, end: length === "day" ? day : null };
}

/** A rough width for a bar's name at the calendar's small text size, in px (generous). */
export function labelWidth(title: string): number {
  return Math.min(260, 20 + Math.round(title.length * 7));
}

/** How far a name may run on past the end of its bar before it has faded out, in px. */
export const CARRY_PX = 120;

/**
 * A bar too narrow for its name (Lucas, 6 dec: a fade instead of "..."): the name starts
 * inside the bar and carries on past its end into the task's own lane; the bar fades out,
 * and the name's last stretch fades too. `box` is the name's width from the bar's left
 * edge. null: the name fits inside the bar (or the calendar's width isn't known yet).
 */
export function labelCarry(
  from: number,
  to: number,
  days: number,
  width: number,
  label: number,
): { box: number } | null {
  if (width <= 0 || days <= 0) return null;
  const col = width / days;
  const barPx = (to - from + 1) * col - 6;
  if (barPx >= label) return null;
  const room = (days - from) * col - 4;
  return { box: Math.round(Math.min(label, barPx + CARRY_PX, room)) };
}
