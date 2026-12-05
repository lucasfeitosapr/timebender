// Shared reactive theme state. The only place that touches <html> attributes
// and localStorage for the theme.
import { DEFAULT_PREFS, parsePrefs, toAttributes, type ThemePrefs } from "../theme/prefs";

const STORAGE_KEY = "timebender.theme.v1";

export const theme: ThemePrefs = $state({ ...DEFAULT_PREFS });

function apply(prefs: ThemePrefs): void {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(toAttributes(prefs))) root.setAttribute(name, value);
}

/** Read stored prefs and apply them. Call once, before mounting the app (no flash). */
export function initTheme(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // storage can be unavailable (privacy modes); defaults are fine
  }
  Object.assign(theme, parsePrefs(stored));
  apply(theme);
}

export function setTheme(patch: Partial<ThemePrefs>): void {
  Object.assign(theme, parsePrefs({ ...theme, ...patch }));
  apply(theme);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // not fatal: the choice just won't survive a reload
  }
}
