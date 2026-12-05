// Shared view prefs: "not planned yet" list on/off, "last edited" markers, and which
// projects are collapsed inside the list. The only place that stores them.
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

export function setView(patch: Partial<Pick<ViewPrefs, "notPlanned" | "lastEdited">>): void {
  Object.assign(view, patch);
  save();
}

export function toggleListProject(key: string): void {
  view.listCollapsed = view.listCollapsed.includes(key)
    ? view.listCollapsed.filter((k) => k !== key)
    : [...view.listCollapsed, key];
  save();
}
