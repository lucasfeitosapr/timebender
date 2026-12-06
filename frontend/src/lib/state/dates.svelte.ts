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
}

export const dates: DatesState = $state({
  editing: null,
  busy: false,
  error: null,
  undo: null,
  note: null,
});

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
