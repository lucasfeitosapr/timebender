// Date write-back on the page (milestone 3, step 04): which task's dates are being edited,
// the last write (offered back as "Undo"), and calm messages. Only this module and
// vault.svelte.ts call the API for the vault. Diagram: docs/logic/date-editor.md
import { ApiError, putDates, undoWrite } from "../api/client";
import type { IsoDate, Task } from "../api/types";
import { refusal, writeSummary } from "../domain/dateedit";
import { loadVault, vault } from "./vault.svelte";

interface Editing {
  taskId: string;
  title: string;
  start: IsoDate | null;
  end: IsoDate | null;
  /** The note's revision when the editor opened: the write is based on what was shown. */
  rev: string;
}

interface DatesState {
  editing: Editing | null;
  busy: boolean;
  /** Why the last save failed; shown in the editor while it is open, else in the strip. */
  error: string | null;
  /** The last write, offered back until the next one. */
  undo: { writeId: string; title: string; label: string } | null;
  /** A short line after an undo. */
  note: string | null;
  /** Step 05: the id of the card being dragged from "not planned yet", while it is. */
  dragging: string | null;
}

export const dates: DatesState = $state({
  editing: null,
  busy: false,
  error: null,
  undo: null,
  note: null,
  dragging: null,
});

/** The drag's data type: only TimeBender's own cards can be dropped on a day. */
export const TASK_MIME = "application/x-timebender-task";

export function openDates(task: Task, message: string | null = null): void {
  dates.editing = {
    taskId: task.id,
    title: task.title,
    start: task.start,
    end: task.end,
    rev: task.rev,
  };
  dates.error = message;
}

export function closeDates(): void {
  dates.editing = null;
  dates.error = null;
}

/** Send the dates; true when the note now has them (the editor can close). */
export async function saveDates(start: IsoDate | null, end: IsoDate | null): Promise<boolean> {
  const e = dates.editing;
  if (!e || dates.busy) return false;
  dates.busy = true;
  dates.error = null;
  try {
    const res = await putDates(e.taskId, e.rev, start, end);
    dates.note = null;
    dates.undo = res.write_id
      ? {
          writeId: res.write_id,
          title: e.title,
          label: writeSummary(e.title, res.start, res.end),
        }
      : dates.undo;
    dates.editing = null;
    await loadVault();
    return true;
  } catch (err) {
    const r =
      err instanceof ApiError
        ? refusal(err.reason, err.detail, e.title)
        : refusal(undefined, undefined, e.title);
    dates.error = r.message;
    if (r.reload) {
      await loadVault();
      // "Try again" now means: based on the note as it is now.
      const fresh = vault.data?.tasks.find((t) => t.id === e.taskId);
      if (fresh && dates.editing?.taskId === e.taskId) openDates(fresh, r.message);
      else if (!fresh) dates.editing = null;
    }
    return false;
  } finally {
    dates.busy = false;
  }
}

/**
 * A write straight from the calendar: a card dropped on a day (step 05), a bar dragged or
 * moved with the keyboard (step 06). Same write and Undo as the editor; based on the task
 * as the page showed it. A refusal shows in the strip.
 */
export async function setTaskDates(
  task: Task,
  start: IsoDate | null,
  end: IsoDate | null,
): Promise<void> {
  if (dates.busy) return;
  dates.busy = true;
  dates.error = null;
  try {
    const res = await putDates(task.id, task.rev, start, end);
    dates.note = null;
    if (res.write_id)
      dates.undo = {
        writeId: res.write_id,
        title: task.title,
        label: writeSummary(task.title, res.start, res.end),
      };
  } catch (err) {
    dates.error =
      err instanceof ApiError
        ? refusal(err.reason, err.detail, task.title).message
        : refusal(undefined, undefined, task.title).message;
  } finally {
    dates.busy = false;
    await loadVault();
  }
}

/** Put the note back as it was before the last write. */
export async function undoDates(): Promise<void> {
  const last = dates.undo;
  if (!last || dates.busy) return;
  dates.busy = true;
  dates.error = null;
  try {
    await undoWrite(last.writeId);
    dates.undo = null;
    dates.note = `Undone: “${last.title}” has its earlier dates again.`;
  } catch (err) {
    dates.undo = null;
    dates.error =
      err instanceof ApiError && err.detail
        ? err.detail
        : "Undo didn't go through. The note is as it was after the change.";
  } finally {
    dates.busy = false;
    await loadVault();
  }
}

export function dismissDates(): void {
  dates.undo = null;
  dates.note = null;
  dates.error = null;
}
