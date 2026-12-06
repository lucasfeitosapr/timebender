// Calendar zoom levels (milestone 3, step 06c; item 37): a month, two weeks or a week.
// Weeks run Monday to Sunday, like History. Pure (zoom.test.ts). Diagram: docs/logic/zoom.md
import type { DayWindow } from "./bars";
import { fromDay } from "./dates";

export type Zoom = "month" | "2weeks" | "week" | "day";

export const ZOOMS: readonly { zoom: Zoom; label: string }[] = [
  { zoom: "month", label: "Month" },
  { zoom: "2weeks", label: "2 weeks" },
  { zoom: "week", label: "Week" },
  { zoom: "day", label: "Day" },
];

const MS_PER_DAY = 86_400_000;
const utc = (day: number): Date => new Date(day * MS_PER_DAY);
/** Monday = 0 … Sunday = 6. */
const weekday = (day: number): number => (utc(day).getUTCDay() + 6) % 7;

function monthOfDay(day: number, shift = 0): DayWindow {
  const d = utc(day);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + shift, 1) / MS_PER_DAY;
  const last = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + shift + 1, 1) / MS_PER_DAY - 1;
  return { first, last };
}

/** The days shown for a zoom around `anchor` (a day number). */
export function zoomWindow(zoom: Zoom, anchor: number): DayWindow {
  if (zoom === "month") return monthOfDay(anchor);
  if (zoom === "day") return { first: anchor, last: anchor };
  const monday = anchor - weekday(anchor);
  return { first: monday, last: monday + (zoom === "week" ? 6 : 13) };
}

/** ‹ / ›: a month, a week or two weeks earlier or later. */
export function moveAnchor(zoom: Zoom, anchor: number, n: number): number {
  if (zoom === "month") return monthOfDay(anchor, n).first;
  return anchor + n * (zoom === "day" ? 1 : zoom === "week" ? 7 : 14);
}

/** Changing zoom: stay on today when it is in view, else on the first day in view. */
export function zoomAnchor(anchor: number, today: number, shown: DayWindow): number {
  return today >= shown.first && today <= shown.last ? today : shown.first;
}

const fmt = (day: number, opts: Intl.DateTimeFormatOptions): string =>
  utc(day).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
const DMY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

/** "December 2026", "30 Nov – 6 Dec 2026", "28 Dec 2026 – 10 Jan 2027". */
export function windowLabel(zoom: Zoom, w: DayWindow): string {
  if (zoom === "month") return fmt(w.first, { month: "long", year: "numeric" });
  if (zoom === "day") return fmt(w.first, { weekday: "short", ...DMY }).replace(",", "");
  const sameYear = fromDay(w.first).slice(0, 4) === fromDay(w.last).slice(0, 4);
  const from = fmt(w.first, sameYear ? { day: "numeric", month: "short" } : DMY);
  return `${from} – ${fmt(w.last, DMY)}`;
}

/** For the bar's label: "worked 2 h on 1 day this week". */
export function periodWords(zoom: Zoom): string {
  return zoom === "month"
    ? "this month"
    : zoom === "week"
      ? "this week"
      : zoom === "day"
        ? "this day"
        : "these two weeks";
}

/** A column in the window's last quarter (at least 2 days): hints there sit on the left. */
export function nearEnd(col: number, days: number): boolean {
  return col >= days - Math.max(2, Math.floor(days / 4));
}

// --- Scrolling sideways in Week and 2 weeks (Lucas, 6 dec: "keep seeing the days ahead") ---
// The calendar draws SCREENS screens of days and re-centres when the view nears an edge,
// so scrolling never runs out. A month fits the screen and does not scroll.

/** Days on one screen: 1, 7 or 14; null for a month (no sideways scrolling). */
export function visibleDays(zoom: Zoom): number | null {
  return zoom === "day" ? 1 : zoom === "week" ? 7 : zoom === "2weeks" ? 14 : null;
}

/** Screens of days drawn: two before the one asked for, three after. */
export const SCREENS = 6;

/** The days drawn so that `first` (the first day on screen) sits two screens in. */
export function drawnRange(first: number, visible: number): DayWindow {
  return { first: first - 2 * visible, last: first + (SCREENS - 2) * visible - 1 };
}

/** The screen starting at `first` is within half a screen of the drawn range's ends. */
export function nearDrawnEdge(first: number, visible: number, drawn: DayWindow): boolean {
  return first < drawn.first + visible / 2 || first + visible > drawn.last + 1 - visible / 2;
}

const mondayOf = (day: number): number => day - weekday(day);

/**
 * ‹ / › from wherever the view was scrolled to: forward to the next week (or two) starting
 * on a Monday; back to this week's Monday when the view starts mid-week, else the one before.
 */
export function stepFrom(first: number, zoom: Zoom, n: number): number {
  if (zoom === "day") return first + n;
  const weeks = zoom === "2weeks" ? 2 : 1;
  if (n > 0) return mondayOf(first) + 7 * weeks * n;
  return mondayOf(first - 1) - 7 * (weeks * -n - 1);
}

export function parseZoom(v: unknown): Zoom {
  return v === "week" || v === "2weeks" || v === "day" ? v : "month";
}
