// History tab (milestone 2, step 06b): a week (Monday to Sunday, the default) or a month of
// entries, moved back and forth, filtered by project, summed. Pure (history.test.ts).
import type { Entry, IsoDate, Spent } from "../api/types";
import { fromDay, toDay, todayIso } from "./dates";
import { newestFirst } from "./today";

export type Span = "week" | "month";

export interface Range {
  span: Span;
  start: IsoDate;
  /** Included. */
  end: IsoDate;
}

const MS_PER_DAY = 86_400_000;

/** Monday = 0 … Sunday = 6, for a day number (days since 1970-01-01, a Thursday). */
const weekday = (day: number): number => (new Date(day * MS_PER_DAY).getUTCDay() + 6) % 7;

function weekFromDay(day: number): Range {
  const monday = day - weekday(day);
  return { span: "week", start: fromDay(monday), end: fromDay(monday + 6) };
}

function monthFrom(year: number, month: number): Range {
  const first = Date.UTC(year, month, 1) / MS_PER_DAY;
  const last = Date.UTC(year, month + 1, 1) / MS_PER_DAY - 1;
  return { span: "month", start: fromDay(first), end: fromDay(last) };
}

/** The week (Monday to Sunday) holding `now` on the person's clock. */
export function weekOf(now: Date): Range {
  return weekFromDay(toDay(todayIso(now)) as number);
}

/** The calendar month holding `now`. */
export function monthOf(now: Date): Range {
  return monthFrom(now.getFullYear(), now.getMonth());
}

/** `n` weeks or months later (negative: earlier). */
export function shiftRange(range: Range, n: number): Range {
  const start = toDay(range.start) as number;
  if (range.span === "week") return weekFromDay(start + 7 * n);
  const d = new Date(start * MS_PER_DAY);
  return monthFrom(d.getUTCFullYear(), d.getUTCMonth() + n);
}

const utc = (iso: IsoDate): Date => new Date(`${iso}T00:00:00Z`);
const fmt = (iso: IsoDate, opts: Intl.DateTimeFormatOptions): string =>
  utc(iso).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

/** "30 Nov – 6 Dec 2026", "28 Dec 2026 – 3 Jan 2027", "December 2026". */
export function rangeLabel(range: Range): string {
  if (range.span === "month") return fmt(range.start, { month: "long", year: "numeric" });
  const sameYear = range.start.slice(0, 4) === range.end.slice(0, 4);
  const from = fmt(range.start, sameYear ? { day: "numeric", month: "short" } : dayMonthYear);
  return `${from} – ${fmt(range.end, dayMonthYear)}`;
}
const dayMonthYear: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

export interface DayTotal {
  date: IsoDate;
  /** "Mon 30" */
  label: string;
  seconds: number;
}

/** Every day of the range with its time on tasks (0 when none), for the per-day bars. */
export function weekDays(range: Range, byDay: Readonly<Record<IsoDate, number>>): DayTotal[] {
  const out: DayTotal[] = [];
  const last = toDay(range.end) as number;
  for (let day = toDay(range.start) as number; day <= last; day++) {
    const date = fromDay(day);
    out.push({
      date,
      label: fmt(date, { weekday: "short", day: "numeric" }).replace(",", ""),
      seconds: byDay[date] ?? 0,
    });
  }
  return out;
}

export interface DayGroup {
  date: IsoDate;
  /** "Wed 2 Dec" */
  label: string;
  entries: Entry[];
}

/** Entries by the local day they started: newest day first, newest entry first. */
export function byDayGroups(entries: readonly Entry[]): DayGroup[] {
  const groups = new Map<IsoDate, Entry[]>();
  for (const e of newestFirst(entries)) {
    const date = todayIso(new Date(e.start));
    const list = groups.get(date);
    if (list) list.push(e);
    else groups.set(date, [e]);
  }
  return [...groups.entries()].map(([date, list]) => ({
    date,
    label: fmt(date, { weekday: "short", day: "numeric", month: "short" }).replace(",", ""),
    entries: list,
  }));
}

/**
 * One project's entries and totals (null: everything). The server's numbers are kept: the
 * project total is its `by_project`, its tasks are the `by_task` of its entries. The session
 * timer belongs to no project, so it reads 0 under a filter.
 */
export function filterRange(
  entries: readonly Entry[],
  spent: Spent,
  project: string | null,
): { entries: readonly Entry[]; spent: Spent } {
  if (project === null) return { entries, spent };
  const kept = entries.filter((e) => e.kind === "task" && e.project === project);
  const taskIds = new Set(kept.flatMap((e) => (e.task_id ? [e.task_id] : [])));
  const total = spent.by_project[project] ?? 0;
  return {
    entries: kept,
    spent: {
      tasks: total,
      session: 0,
      by_task: Object.fromEntries(Object.entries(spent.by_task).filter(([id]) => taskIds.has(id))),
      by_project: total > 0 ? { [project]: total } : {},
    },
  };
}

/**
 * Time on tasks per local day, from the entries themselves: split at midnight, running ones
 * counted up to `now`, only days inside the range. The bars use it under a project filter
 * (the server's `by_day` covers every project).
 */
export function dayTotals(
  entries: readonly Entry[],
  now: Date,
  range: Range,
): Record<IsoDate, number> {
  const out: Record<IsoDate, number> = {};
  for (const e of entries) {
    if (e.kind !== "task") continue;
    let from = Date.parse(e.start);
    const to = e.stop ? Date.parse(e.stop) : now.getTime();
    while (from < to) {
      const d = new Date(from);
      const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const upTo = Math.min(to, midnight);
      const date = todayIso(d);
      if (date >= range.start && date <= range.end) {
        out[date] = (out[date] ?? 0) + Math.round((upTo - from) / 1000);
      }
      from = upTo;
    }
  }
  return out;
}
