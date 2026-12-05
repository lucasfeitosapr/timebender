// Shared sidebar state: project order, collapsed projects, pinned colors.
// The only place that reads/writes these prefs in localStorage.
import { moveKey, parseSidebarPrefs, pinColors, type SidebarPrefs } from "../domain/sidebar";

const STORAGE_KEY = "timebender.sidebar.v1";

export const sidebar: SidebarPrefs = $state(load());

function load(): SidebarPrefs {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // storage can be unavailable (privacy modes); defaults are fine
  }
  return parseSidebarPrefs(stored);
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sidebar));
  } catch {
    // not fatal: the choice just won't survive a reload
  }
}

export function isCollapsed(key: string): boolean {
  return sidebar.collapsed.includes(key);
}

export function toggleCollapsed(key: string): void {
  sidebar.collapsed = isCollapsed(key)
    ? sidebar.collapsed.filter((k) => k !== key)
    : [...sidebar.collapsed, key];
  save();
}

export function setAllCollapsed(keys: readonly string[], collapsed: boolean): void {
  sidebar.collapsed = collapsed ? [...keys] : [];
  save();
}

/** Move a project within the current visible order. */
export function moveProject(order: readonly string[], key: string, toIndex: number): void {
  sidebar.order = moveKey(order, key, toIndex);
  save();
}

/** Pin colors for projects seen for the first time. Writes only when something changed. */
export function ensurePins(keys: readonly string[]): void {
  const next = pinColors(keys, sidebar.pins);
  if (Object.keys(next.projects).length === Object.keys(sidebar.pins.projects).length) return;
  sidebar.pins = next;
  save();
}
