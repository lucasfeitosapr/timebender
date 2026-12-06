// The date editor's rules (milestone 3, step 04): what the inputs hold, whether a draft can
// be sent, and the calm sentences around a write. Pure (dateedit.test.ts).
// Diagram: docs/logic/date-editor.md
import type { IsoDate, Task } from "../api/types";
import { toDay } from "./dates";

/** What the two date inputs hold: "YYYY-MM-DD", or "" for "no date". */
export interface DateDraft {
  start: string;
  end: string;
}

export type DraftCheck =
  | { ok: true; start: IsoDate | null; end: IsoDate | null; same: boolean }
  | { ok: false; message: string };

export function draftOf(task: Pick<Task, "start" | "end">): DateDraft {
  return { start: task.start ?? "", end: task.end ?? "" };
}

const short = (iso: IsoDate): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** Can this draft be sent? Same rules as the backend's edit, so a refusal is rare. */
export function checkDraft(task: Pick<Task, "start" | "end">, draft: DateDraft): DraftCheck {
  const start = draft.start.trim() || null;
  const end = draft.end.trim() || null;
  if (start !== null && toDay(start) === null)
    return { ok: false, message: "That start isn't a calendar day." };
  if (end !== null && toDay(end) === null)
    return { ok: false, message: "That end isn't a calendar day." };
  if (start !== null && end !== null && (toDay(end) ?? 0) < (toDay(start) ?? 0))
    return {
      ok: false,
      message: `The end comes before the start. Pick an end on or after ${short(start)}.`,
    };
  return { ok: true, start, end, same: start === task.start && end === task.end };
}

/** "3 Dec → 5 Dec", "3 Dec", "from 3 Dec", "until 5 Dec", "no dates". */
export function describeDates(start: IsoDate | null, end: IsoDate | null): string {
  if (start && end) return start === end ? short(start) : `${short(start)} → ${short(end)}`;
  if (start) return `from ${short(start)}`;
  if (end) return `until ${short(end)}`;
  return "no dates";
}

/** The strip's line after a write, before "Undo". */
export function writeSummary(title: string, start: IsoDate | null, end: IsoDate | null): string {
  return start || end ? `“${title}”: ${describeDates(start, end)}.` : `“${title}”: dates removed.`;
}

/** What to say when the server refused, and whether the page should reload the vault. */
export function refusal(
  reason: string | undefined,
  serverMessage: string | undefined,
  title: string,
): { message: string; reload: boolean } {
  if (reason === "changed")
    return {
      message: `“${title}” changed in the vault since the page read it. Reloaded: try again.`,
      reload: true,
    };
  if (reason === "not-found")
    return {
      message: `“${title}” isn't in the vault any more (moved or renamed?). Reloaded.`,
      reload: true,
    };
  return {
    message: serverMessage ?? `The dates of “${title}” weren't saved. Nothing in the note changed.`,
    reload: false,
  };
}
