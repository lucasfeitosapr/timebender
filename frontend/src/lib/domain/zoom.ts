// Calendar zoom levels (milestone 3, step 06c; item 37): a month, two weeks or a week.
// Weeks run Monday to Sunday, like History. Pure (zoom.test.ts). Diagram: docs/logic/zoom.md
import type { DayWindow } from "./bars";
import { fromDay } from "./dates";

export type Zoom = "month" | "2weeks" | "week";

export const ZOOMS: readonly { zoom: Zoom; label: string }[] = [
  { zoom: "month", label: "Month" },
  { zoom: "2weeks", label: "2 weeks" },
  { zoom: "week", label: "Week" },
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
  const monday = anchor - weekday(anchor);
  return { first: monday, last: monday + (zoom === "week" ? 6 : 13) };
}

/** ‹ / ›: a month, a week or two weeks earlier or later. */
export function moveAnchor(zoom: Zoom, anchor: number, n: number): number {
  if (zoom === "month") return monthOfDay(anchor, n).first;
  return anchor + n * (zoom === "week" ? 7 : 14);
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
  const sameYear = fromDay(w.first).slice(0, 4) === fromDay(w.last).slice(0, 4);
  const from = fmt(w.first, sameYear ? { day: "numeric", month: "short" } : DMY);
  return `${from} – ${fmt(w.last, DMY)}`;
}

/** For the bar's label: "worked 2 h on 1 day this week". */
export function periodWords(zoom: Zoom): string {
  return zoom === "month" ? "this month" : zoom === "week" ? "this week" : "these two weeks";
}

/** A column in the window's last quarter (at least 2 days): hints there sit on the left. */
export function nearEnd(col: number, days: number): boolean {
  return col >= days - Math.max(2, Math.floor(days / 4));
}

export function parseZoom(v: unknown): Zoom {
  return v === "week" || v === "2weeks" ? v : "month";
}
