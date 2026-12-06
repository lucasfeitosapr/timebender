// Shared calendar view state: the day the view is anchored on and today's date. The zoom
// (month, two weeks, a week; M3 step 06c) is a saved view pref; the anchor is not saved:
// the calendar always opens on today.
import { todayIso, toDay } from "../domain/dates";
import { moveAnchor, zoomAnchor, zoomWindow, type Zoom } from "../domain/zoom";
import { setView, view } from "./view.svelte";

const todayDay = (): number => toDay(todayIso()) ?? 0;

export const calendar: { anchor: number; today: string } = $state({
  anchor: todayDay(),
  today: todayIso(),
});

/** ‹ / ›: a month, two weeks or a week back or forward. */
export function moveCalendar(n: number): void {
  calendar.anchor = moveAnchor(view.calendarZoom, calendar.anchor, n);
}

export function showToday(): void {
  calendar.today = todayIso();
  calendar.anchor = todayDay();
}

/** A new zoom keeps today in view when it was, else starts where the old view started. */
export function setZoom(zoom: Zoom): void {
  if (zoom === view.calendarZoom) return;
  const shown = zoomWindow(view.calendarZoom, calendar.anchor);
  calendar.anchor = zoomAnchor(calendar.anchor, toDay(calendar.today) ?? 0, shown);
  setView({ calendarZoom: zoom });
}
