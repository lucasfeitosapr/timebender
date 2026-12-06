// Today (milestone 2, step 05): the day's entries, fixing their times, adding a past entry,
// time spent per task and project. Pure and framework-free (today.test.ts). Times typed
// and shown on the person's clock; sent as instants.
import type { Entry, IsoDate, IsoDateTime, RetimeBody, Spent } from "../api/types";

const SLACK_MS = 60_000; // the server's allowance for clock drift
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const BAD_TEXT = "Pick times like 17:30.";
const FUTURE = "That's in the future.";

type Result<T> = { ok: T } | { error: string };

const pad = (n: number): string => String(n).padStart(2, "0");

/** "09:05" on the person's clock. */
export function clockTime(iso: IsoDateTime): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Latest start first, like a diary read from the top. */
export function newestFirst(entries: readonly Entry[]): Entry[] {
  return [...entries].sort(
    (a, b) => Date.parse(b.start) - Date.parse(a.start) || b.id.localeCompare(a.id),
  );
}

/** `hhmm` on the local calendar day of `day`, or null when the text is not a clock time. */
function onDay(day: Date, hhmm: string): Date | null {
  const m = HHMM.exec(hhmm.trim());
  if (!m) return null;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(m[1]), Number(m[2]));
}

/** A stop earlier than the start belongs to the next day (an entry across midnight). */
function after(start: Date, stop: Date): Date {
  const out = new Date(stop);
  if (out < start) out.setDate(out.getDate() + 1);
  return out;
}

const future = (t: Date, now: Date): boolean => t.getTime() > now.getTime() + SLACK_MS;

/**
 * New clock times for an entry, on the day it started. A running entry only takes a start;
 * a stopped one takes both.
 */
export function retimeBody(
  entry: Entry,
  startText: string,
  stopText: string,
  now: Date,
): Result<RetimeBody> {
  const day = new Date(entry.start);
  const start = onDay(day, startText);
  if (!start) return { error: BAD_TEXT };
  if (entry.stop === null) {
    return future(start, now) ? { error: FUTURE } : { ok: { start: start.toISOString() } };
  }
  const rawStop = onDay(day, stopText);
  if (!rawStop) return { error: BAD_TEXT };
  const stop = after(start, rawStop);
  if (future(start, now) || future(stop, now)) return { error: FUTURE };
  return { ok: { start: start.toISOString(), stop: stop.toISOString() } };
}

/** A past entry added by hand on `date` (local), "07:00"–"07:40". */
export function pastEntryBody(
  date: IsoDate,
  startText: string,
  stopText: string,
  now: Date,
): Result<{ start: IsoDateTime; stop: IsoDateTime }> {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
  const start = onDay(day, startText);
  const rawStop = onDay(day, stopText);
  if (!start || !rawStop) return { error: BAD_TEXT };
  if (rawStop.getTime() === start.getTime()) return { error: "Start and stop are the same." };
  const stop = after(start, rawStop);
  if (future(start, now) || future(stop, now)) return { error: FUTURE };
  return { ok: { start: start.toISOString(), stop: stop.toISOString() } };
}

export interface SpentRow {
  key: string;
  label: string;
  seconds: number;
}

/** `{ key: seconds }` → named rows, most time first. */
export function spentList(
  byKey: Readonly<Record<string, number>>,
  label: (key: string) => string,
): SpentRow[] {
  return Object.entries(byKey)
    .map(([key, seconds]) => ({ key, label: label(key), seconds }))
    .sort((a, b) => b.seconds - a.seconds || a.label.localeCompare(b.label));
}

/**
 * The day's totals as the server counted them, plus `deltaSeconds` (time since its answer)
 * for each running entry: the totals keep moving between requests.
 */
export function liveSpent(spent: Spent, running: readonly Entry[], deltaSeconds: number): Spent {
  const add = Math.max(0, Math.floor(deltaSeconds));
  if (add === 0) return spent;
  const out: Spent = {
    tasks: spent.tasks,
    session: spent.session,
    by_task: { ...spent.by_task },
    by_project: { ...spent.by_project },
  };
  for (const e of running) {
    if (e.kind === "session") {
      out.session += add;
      continue;
    }
    out.tasks += add;
    if (e.task_id) out.by_task[e.task_id] = (out.by_task[e.task_id] ?? 0) + add;
    if (e.project) out.by_project[e.project] = (out.by_project[e.project] ?? 0) + add;
  }
  return out;
}
