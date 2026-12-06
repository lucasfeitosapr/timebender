// Shared view prefs: calendar or board, "not planned yet" list on/off, "last edited" markers,
// what is collapsed in the list and on the board. The only place that stores them.
import { parseViewPrefs, type ViewPrefs } from "../domain/notplanned";

const STORAGE_KEY = "timebender.view.v1";

function load(): ViewPrefs {
  try {
    return parseViewPrefs(localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseViewPrefs(null); // storage unavailable: defaults
  }
}

export const view: ViewPrefs = $state(load());

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(view));
  } catch {
    // not fatal: the choice just won't survive a reload
  }
}

export function setView(
  patch: Partial<
    Pick<
      ViewPrefs,
      | "mode"
      | "notPlanned"
      | "lastEdited"
      | "boardDoneOpen"
      | "todayOpen"
      | "historySpan"
      | "dropLength"
      | "calendarZoom"
    >
  >,
): void {
  Object.assign(view, patch);
  save();
}

const toggled = (list: string[], key: string): string[] =>
  list.includes(key) ? list.filter((k) => k !== key) : [...list, key];

export function toggleListProject(key: string): void {
  view.listCollapsed = toggled(view.listCollapsed, key);
  save();
}

/** Key from `boardGroupKey` (column/project). */
export function toggleBoardGroup(key: string): void {
  view.boardCollapsed = toggled(view.boardCollapsed, key);
  save();
}
