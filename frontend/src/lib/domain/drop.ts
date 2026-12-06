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

/** A rough width for a bar's name at the calendar's small text size, in px. */
export function labelWidth(title: string): number {
  return Math.min(180, 24 + Math.round(title.length * 6.2));
}

export type LabelSide = "inside" | "after" | "before";

/**
 * Where a bar's name goes: inside when it fits, else beside the bar (each open task has
 * its own lane, so the space is free), after it unless the month ends first.
 */
export function labelSide(
  from: number,
  to: number,
  days: number,
  width: number,
  label: number,
): LabelSide {
  if (width <= 0 || days <= 0) return "inside";
  const col = width / days;
  const barPx = (to - from + 1) * col - 6;
  if (barPx >= label) return "inside";
  const after = (days - to - 1) * col;
  const before = from * col;
  if (after >= label) return "after";
  if (before >= label) return "before";
  return "inside";
}
