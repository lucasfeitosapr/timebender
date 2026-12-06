// "Not planned yet": tasks with no start and no end (T4, decided 5 dec: a + c, b optional).
// They wait in a side list instead of taking empty calendar rows; their `updated` day can
// show as a "last edited" marker. Pure (notplanned.test.ts). Diagram: docs/logic/not-planned.md
import type { Task } from "../api/types";
import type { Span } from "./history";
import { toDay } from "./dates";
import type { DayWindow } from "./bars";
import type { DropLength } from "./drop";
import { parseZoom, type Zoom } from "./zoom";

export function isUndated(t: Pick<Task, "start" | "end">): boolean {
  return t.start === null && t.end === null;
}

/** Tasks that get a row in the sidebar and the calendar. */
export function rowTasks(tasks: readonly Task[], listOn: boolean): Task[] {
  return listOn ? tasks.filter((t) => !isUndated(t)) : [...tasks];
}

export interface NotPlannedGroup {
  key: string | null;
  open: Task[];
  /** Undated tasks already done: hidden, only counted. */
  done: number;
}

/** Undated tasks per project, in sidebar order; tasks without a project last. */
export function notPlannedGroups(
  order: readonly string[],
  byProject: ReadonlyMap<string | null, readonly Task[]>,
): NotPlannedGroup[] {
  const groups: NotPlannedGroup[] = [];
  for (const key of [...order, null]) {
    const undated = (byProject.get(key) ?? []).filter(isUndated);
    if (undated.length === 0) continue;
    const open = undated.filter((t) => t.status !== "done");
    groups.push({ key, open, done: undated.length - open.length });
  }
  return groups;
}

export interface EditMark {
  /** Window column, 0 = first day. */
  col: number;
  count: number;
}

/** "Last edited" markers: undated tasks counted per `updated` day inside the window. */
export function editMarks(tasks: readonly Task[], w: DayWindow): EditMark[] {
  const counts = new Map<number, number>();
  for (const t of tasks) {
    if (!isUndated(t)) continue;
    const day = toDay(t.updated);
    if (day === null || day < w.first || day > w.last) continue;
    counts.set(day - w.first, (counts.get(day - w.first) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a - b).map(([col, count]) => ({ col, count }));
}

export type ViewMode = "calendar" | "board" | "history";

export interface ViewPrefs {
  /** Main area: sidebar + calendar, or the board. */
  mode: ViewMode;
  /** Show the "not planned yet" list (and take undated tasks out of the rows). */
  notPlanned: boolean;
  /** Show "last edited" markers. Off by default: activity, not plans. */
  lastEdited: boolean;
  /** Projects collapsed inside the list (separate from the sidebar). */
  listCollapsed: string[];
  /** Board "Done" column open. Closed by default: a count, kept light. */
  boardDoneOpen: boolean;
  /** Project groups collapsed on the board, as `boardGroupKey` (column/project). */
  boardCollapsed: string[];
  /** The "Today" panel under the timers (step 05) open. Closed by default: calm. */
  todayOpen: boolean;
  /** History tab (06b): a week (Monday to Sunday, the default) or a month at a time. */
  historySpan: Span;
  /** M3 step 05: a task dropped on a day gets that day, or a start only (item 35). */
  dropLength: DropLength;
  /** M3 step 06c: the calendar shows a month (default), two weeks or a week. */
  calendarZoom: Zoom;
}

export const DEFAULT_VIEW: Readonly<ViewPrefs> = Object.freeze({
  mode: "calendar",
  notPlanned: true,
  lastEdited: false,
  listCollapsed: [],
  boardDoneOpen: false,
  boardCollapsed: [],
  todayOpen: false,
  historySpan: "week",
  dropLength: "day",
  calendarZoom: "month",
});

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** Accepts anything (stored JSON, objects, garbage) and always returns valid prefs. */
export function parseViewPrefs(raw: unknown): ViewPrefs {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = undefined;
    }
  }
  const obj =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  return {
    mode:
      obj.mode === "board" || obj.mode === "calendar" || obj.mode === "history"
        ? obj.mode
        : DEFAULT_VIEW.mode,
    notPlanned: typeof obj.notPlanned === "boolean" ? obj.notPlanned : DEFAULT_VIEW.notPlanned,
    lastEdited: typeof obj.lastEdited === "boolean" ? obj.lastEdited : DEFAULT_VIEW.lastEdited,
    listCollapsed: strings(obj.listCollapsed),
    boardDoneOpen:
      typeof obj.boardDoneOpen === "boolean" ? obj.boardDoneOpen : DEFAULT_VIEW.boardDoneOpen,
    boardCollapsed: strings(obj.boardCollapsed),
    todayOpen: typeof obj.todayOpen === "boolean" ? obj.todayOpen : DEFAULT_VIEW.todayOpen,
    historySpan: obj.historySpan === "month" ? "month" : DEFAULT_VIEW.historySpan,
    dropLength: obj.dropLength === "start" ? "start" : DEFAULT_VIEW.dropLength,
    calendarZoom: parseZoom(obj.calendarZoom),
  };
}
