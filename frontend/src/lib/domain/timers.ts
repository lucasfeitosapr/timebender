// Running timers (milestone 2, step 03): what the timers strip shows and how "stopped at…"
// becomes an instant. Pure and framework-free (timers.test.ts). Times are shown on the
// person's own clock; the server keeps UTC.
import type { Entry, IsoDateTime } from "../api/types";

/** The server allows a minute of clock drift; so does "stopped at…" when telling today from yesterday. */
const SLACK_MS = 60_000;
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Calm durations: minutes, never ticking seconds. */
export function formatDuration(seconds: number): string {
  const min = Math.floor(Math.max(0, seconds) / 60);
  if (min < 1) return "< 1 min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Seconds in an entry: until its stop, or until `nowMs` while it runs. */
export function elapsedSeconds(entry: Entry, nowMs: number): number {
  const end = entry.stop ? Date.parse(entry.stop) : nowMs;
  return Math.max(0, Math.floor((end - Date.parse(entry.start)) / 1000));
}

const pad = (n: number): string => String(n).padStart(2, "0");
const clock = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** "09:14" today, "yesterday 22:10", or "3 Dec 08:05" further back. */
export function sinceLabel(iso: IsoDateTime, now: Date): string {
  const t = new Date(iso);
  if (sameDay(t, now)) return clock(t);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(t, yesterday)) return `yesterday ${clock(t)}`;
  const date = t.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${date} ${clock(t)}`;
}

/** What a timer is about: its task, else its project, else nothing yet. */
export function entryLabel(
  entry: Entry,
  projectTitle: (key: string) => string = (key) => key,
): string {
  if (entry.kind === "session") return "Session";
  if (entry.task_title) return entry.task_title;
  return entry.project ? projectTitle(entry.project) : "Nothing attached yet";
}

/** The session timer apart (at most one runs); task timers oldest first. */
export function splitRunning(running: readonly Entry[]): {
  session: Entry | null;
  timers: Entry[];
} {
  const session = running.find((e) => e.kind === "session") ?? null;
  const timers = running
    .filter((e) => e.kind !== "session")
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
  return { session, timers };
}

/**
 * "Stopped at 17:30" → the instant to send. The time is on the person's clock today; a time
 * still ahead of now means yesterday (a timer left running overnight). It must not be
 * before the entry started.
 */
export function stopAt(
  hhmm: string,
  entry: Entry,
  now: Date,
): { ok: IsoDateTime } | { error: string } {
  const m = HHMM.exec(hhmm.trim());
  if (!m) return { error: "Pick a time like 17:30." };
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(m[1]), Number(m[2]));
  const start = new Date(entry.start);
  if (at.getTime() > now.getTime() + SLACK_MS) {
    at.setDate(at.getDate() - 1);
    // Yesterday's is before the start too: they meant today, which hasn't come yet.
    if (at.getTime() < start.getTime()) {
      return { error: `${clock(at)} hasn't come yet (it's ${clock(now)}). Pick a time up to now.` };
    }
  }
  if (at.getTime() < start.getTime()) {
    return { error: `That's before it started (${sinceLabel(entry.start, now)}).` };
  }
  return { ok: at.toISOString() };
}

/**
 * "Started at 09:00" on a running timer → its new start. The time is on the person's clock
 * today. A time still ahead of now means yesterday, but only for a timer that already ran
 * from before today (one started today can't have started yesterday: that time just hasn't
 * come yet). Same time as now → nothing to change.
 */
export function startAt(
  hhmm: string,
  entry: Entry,
  now: Date,
): { ok: IsoDateTime } | { error: string } | { same: true } {
  const m = HHMM.exec(hhmm.trim());
  if (!m) return { error: "Pick a time like 09:00." };
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(m[1]), Number(m[2]));
  const start = new Date(entry.start);
  if (at.getTime() > now.getTime() + SLACK_MS) {
    if (sameDay(start, now)) {
      return { error: `${clock(at)} hasn't come yet (it's ${clock(now)}). Pick a time up to now.` };
    }
    at.setDate(at.getDate() - 1);
  }
  // The field shows minutes; the same minute as the current start changes nothing.
  if (Math.floor(start.getTime() / 60_000) === Math.floor(at.getTime() / 60_000)) {
    return { same: true };
  }
  return { ok: at.toISOString() };
}
