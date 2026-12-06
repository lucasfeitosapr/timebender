// History tab (step 06b): the range shown and its entries. Reloads when the range changes
// or after any change to the log (`timers.version`). Only this module asks for a range.
import { ApiError, getTimeRange } from "../api/client";
import type { TimeRange } from "../api/types";
import { monthOf, shiftRange, weekOf, type Range, type Span } from "../domain/history";

interface HistoryState {
  range: Range;
  data: TimeRange | null;
  error: string | null;
  loading: boolean;
  /** Project filter; null = everything. */
  project: string | null;
}

export const history: HistoryState = $state({
  range: weekOf(new Date()),
  data: null,
  error: null,
  loading: false,
  project: null,
});

let asked = 0; // only the latest request may write its answer

export async function loadHistory(): Promise<void> {
  const ticket = ++asked;
  const { start, end } = history.range;
  history.loading = true;
  history.error = null;
  try {
    const data = await getTimeRange(start, end, -new Date().getTimezoneOffset());
    if (ticket === asked) history.data = data;
  } catch (err) {
    if (ticket === asked) {
      history.error =
        err instanceof ApiError ? (err.detail ?? `the server answered ${err.status}`) : String(err);
    }
  } finally {
    if (ticket === asked) history.loading = false;
  }
}

/** Back (-1) or forward (+1) a week or a month. */
export function moveHistory(n: number): void {
  history.range = shiftRange(history.range, n);
}

/** The current week or month. */
export function historyNow(span: Span = history.range.span): void {
  history.range = span === "week" ? weekOf(new Date()) : monthOf(new Date());
}

export function setHistoryProject(project: string | null): void {
  history.project = project;
}
