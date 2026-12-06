// Running timers (step 03). Components read from here; only this module calls the time API.
// The server's "now" sets a clock offset, so elapsed times tick locally without polling.
import {
  ApiError,
  attachEntry,
  continueEntry,
  deleteEntry,
  getTimeDay,
  noteEntry,
  restoreEntry,
  retimeEntry,
  startEntry,
  stopEntry,
} from "../api/client";
import type {
  AttachBody,
  EntryKind,
  IsoDateTime,
  RetimeBody,
  StartBody,
  TimeDay,
} from "../api/types";
import { todayIso } from "../domain/dates";

interface TimersState {
  day: TimeDay | null;
  /** Why the last action failed, in the server's words when it gave them. */
  error: string | null;
  busy: boolean;
  /** Local clock, moved forward by `tick()`; plus `skewMs` it is the server's clock. */
  now: number;
  skewMs: number;
  /** The entry just deleted, offered back until the next action (step 05). */
  undo: { id: string; label: string } | null;
  /** Goes up after every change to the log, so other views (History) know to reload. */
  version: number;
}

export const timers: TimersState = $state({
  day: null,
  error: null,
  busy: false,
  now: Date.now(),
  skewMs: 0,
  undo: null,
  version: 0,
});

function reason(err: unknown): string {
  if (err instanceof ApiError) return err.detail ?? `the server answered ${err.status}`;
  return err instanceof Error ? err.message : String(err);
}

/** The server's idea of now, from the local clock. */
export function serverNow(): number {
  return timers.now + timers.skewMs;
}

export function tick(): void {
  timers.now = Date.now();
}

export async function loadTimers(): Promise<void> {
  const asked = new Date();
  try {
    const day = await getTimeDay(todayIso(asked), -asked.getTimezoneOffset());
    timers.day = day;
    timers.now = Date.now();
    timers.skewMs = Date.parse(day.now) - timers.now;
  } catch (err) {
    timers.error = reason(err);
  }
}

async function act(run: () => Promise<unknown>): Promise<boolean> {
  timers.busy = true;
  timers.error = null;
  timers.undo = null;
  try {
    await run();
    return true;
  } catch (err) {
    timers.error = reason(err);
    return false;
  } finally {
    await loadTimers();
    timers.version += 1;
    timers.busy = false;
  }
}

/** Start now with nothing attached, or the session timer. */
export function startTimer(kind: EntryKind): Promise<boolean> {
  return act(() => startEntry({ kind }));
}

/** Start now on a task (▶ on a card or a sidebar row, step 04). */
export function startOnTask(taskId: string): Promise<boolean> {
  return act(() => startEntry({ task_id: taskId }));
}

/** Start now on whatever the body says (a pinned timer's ▶, step 06b). */
export function startWith(body: StartBody): Promise<boolean> {
  return act(() => startEntry(body));
}

/** Start now on a project alone (▶ on a sidebar project row). */
export function startOnProject(project: string): Promise<boolean> {
  return act(() => startEntry({ project }));
}

/** Attach a task or a project to a timer, or detach (an empty body). */
export function attachTimer(id: string, body: AttachBody): Promise<boolean> {
  return act(() => attachEntry(id, body));
}

/** Stop now, or at an earlier instant ("stopped at…"). */
export function stopTimer(id: string, at?: IsoDateTime): Promise<boolean> {
  return act(() => stopEntry(id, at));
}

// --- Today (step 05) ---

/** New start and/or stop for an entry. */
export function retimeTimer(id: string, body: RetimeBody): Promise<boolean> {
  return act(() => retimeEntry(id, body));
}

/** Set the note; empty text clears it. */
export function noteTimer(id: string, note: string): Promise<boolean> {
  const text = note.trim();
  return act(() => noteEntry(id, text === "" ? null : text));
}

/** A new running entry like this one, from now. */
export function continueTimer(id: string): Promise<boolean> {
  return act(() => continueEntry(id));
}

/** A past entry added by hand (start and stop given). */
export function addPastEntry(body: StartBody): Promise<boolean> {
  return act(() => startEntry(body));
}

/** Delete, then offer it back: `label` says what Undo restores. */
export async function deleteTimer(id: string, label: string): Promise<boolean> {
  const ok = await act(() => deleteEntry(id));
  if (ok) timers.undo = { id, label };
  return ok;
}

export function undoDelete(): Promise<boolean> {
  const last = timers.undo;
  if (!last) return Promise.resolve(false);
  return act(() => restoreEntry(last.id));
}

export function clearTimerError(): void {
  timers.error = null;
}
