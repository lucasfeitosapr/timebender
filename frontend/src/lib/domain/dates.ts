// Calendar days as integers (days since 1970-01-01, UTC), so date math never meets
// time zones or daylight saving. Pure and framework-free (dates.test.ts).
import type { IsoDate } from "../api/types";

const MS_PER_DAY = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "YYYY-MM-DD" → day number, or null when the text is not a real calendar day. */
export function toDay(iso: string | null | undefined): number | null {
  const m = iso ? ISO_DAY.exec(iso) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const ms = Date.UTC(y, mo, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo || back.getUTCDate() !== d)
    return null;
  return ms / MS_PER_DAY;
}

/** Day number → "YYYY-MM-DD". */
export function fromDay(day: number): IsoDate {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** The local calendar date of `now` (what the person sees on their clock). */
export function todayIso(now: Date = new Date()): IsoDate {
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** A calendar month; `month` is 0-based like Date (0 = January). */
export interface YearMonth {
  year: number;
  month: number;
}

export interface CalendarDay {
  day: number;
  iso: IsoDate;
  /** Day of the month, 1–31. */
  date: number;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  weekend: boolean;
}

export function monthDays({ year, month }: YearMonth): CalendarDay[] {
  const first = Date.UTC(year, month, 1) / MS_PER_DAY;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return rangeDays(first, first + count - 1);
}

/** Every day from `first` to `last`, both included (M3 06c: weeks as well as months). */
export function rangeDays(first: number, last: number): CalendarDay[] {
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
    const day = first + i;
    const d = new Date(day * MS_PER_DAY);
    const weekday = d.getUTCDay();
    return {
      day,
      iso: fromDay(day),
      date: d.getUTCDate(),
      weekday,
      weekend: weekday === 0 || weekday === 6,
    };
  });
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const total = year * 12 + month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}
