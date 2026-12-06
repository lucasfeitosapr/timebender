// The time log behind the calendar's "worked" strips (step 06b): the entries touching the
// visible month. The calendar reloads it when the month changes and after any change to
// the log (`timers.version`). Only this module asks for the calendar's range.
import { getTimeRange } from "../api/client";
import type { Entry, IsoDate } from "../api/types";

export const worked: { entries: readonly Entry[] } = $state({ entries: [] });

let asked = 0; // only the latest request may write its answer

/** Quiet on failure: the strips are extra; the calendar works without them. */
export async function loadWorked(start: IsoDate, end: IsoDate): Promise<void> {
  const ticket = ++asked;
  try {
    const data = await getTimeRange(start, end, -new Date().getTimezoneOffset());
    if (ticket === asked) worked.entries = data.entries;
  } catch {
    if (ticket === asked) worked.entries = [];
  }
}
