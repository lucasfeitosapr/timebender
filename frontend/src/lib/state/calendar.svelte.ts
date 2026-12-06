// Shared calendar view state: the day the view is anchored on and today's date. The zoom
// (month, two weeks, a week; M3 step 06c) is a saved view pref; the anchor is not saved:
// the calendar always opens on today. Week and 2 weeks scroll sideways (Lucas, 6 dec): the
// calendar reports the first day on screen in `visibleFirst`; ‹ › and the label follow it.
import { todayIso, toDay } from "../domain/dates";
import {
  moveAnchor,
  stepFrom,
  visibleDays,
  windowLabel,
  zoomAnchor,
  zoomWindow,
  type Zoom,
} from "../domain/zoom";
import type { DayWindow } from "../domain/bars";
import { setView, view } from "./view.svelte";

const todayDay = (): number => toDay(todayIso()) ?? 0;

export const calendar: {
  anchor: number;
  today: string;
  /** Week / 2 weeks: the first day on screen, as scrolled; null for a month. */
  visibleFirst: number | null;
  /** Goes up on ‹ › Today and a zoom change: the calendar scrolls to `anchor`'s window. */
  jump: number;
} = $state({
  anchor: todayDay(),
  today: todayIso(),
  visibleFirst: null,
  jump: 0,
});

/** The days on screen now. */
export function onScreen(zoom: Zoom = view.calendarZoom): DayWindow {
  const v = visibleDays(zoom);
  if (v === null || calendar.visibleFirst === null) return zoomWindow(zoom, calendar.anchor);
  return { first: calendar.visibleFirst, last: calendar.visibleFirst + v - 1 };
}

/** "December 2026", "30 Nov – 6 Dec 2026": what is on screen. */
export function calendarLabel(): string {
  return windowLabel(view.calendarZoom, onScreen());
}

/** ‹ / ›: a month, two weeks or a week back or forward, from what is on screen. */
export function moveCalendar(n: number): void {
  const zoom = view.calendarZoom;
  calendar.anchor =
    visibleDays(zoom) !== null && calendar.visibleFirst !== null
      ? stepFrom(calendar.visibleFirst, zoom, n)
      : moveAnchor(zoom, calendar.anchor, n);
  calendar.jump += 1;
}

export function showToday(): void {
  calendar.today = todayIso();
  calendar.anchor = todayDay();
  calendar.jump += 1;
}

/** A new zoom keeps today in view when it was, else starts where the old view started. */
export function setZoom(zoom: Zoom): void {
  if (zoom === view.calendarZoom) return;
  calendar.anchor = zoomAnchor(calendar.anchor, toDay(calendar.today) ?? 0, onScreen());
  calendar.visibleFirst = null;
  setView({ calendarZoom: zoom });
  calendar.jump += 1;
}
