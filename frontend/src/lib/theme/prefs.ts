// Theme preferences: pure, validated, framework-free (unit-tested in prefs.test.ts).
// The CSS reads three attributes on <html>; see docs/THEMING.md.

export const THEMES = ["eco"] as const; // "neon" joins later
export const BAR_STYLES = ["gloss", "flat"] as const;
export const AERO_LEVELS = [1, 2, 3] as const;

export type ThemeName = (typeof THEMES)[number];
export type BarStyle = (typeof BAR_STYLES)[number];
export type AeroLevel = (typeof AERO_LEVELS)[number];

export interface ThemePrefs {
  theme: ThemeName;
  bars: BarStyle;
  aero: AeroLevel;
}

export const DEFAULT_PREFS: Readonly<ThemePrefs> = Object.freeze({
  theme: "eco",
  bars: "gloss",
  aero: 2,
});

function oneOf<T>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Accepts anything (stored JSON, objects, garbage) and always returns valid prefs. */
export function parsePrefs(raw: unknown): ThemePrefs {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = undefined;
    }
  }
  const obj = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
  return {
    theme: oneOf(THEMES, obj.theme, DEFAULT_PREFS.theme),
    bars: oneOf(BAR_STYLES, obj.bars, DEFAULT_PREFS.bars),
    aero: oneOf(AERO_LEVELS, obj.aero, DEFAULT_PREFS.aero),
  };
}

export function toAttributes(
  p: ThemePrefs,
): Record<"data-theme" | "data-bars" | "data-aero", string> {
  return { "data-theme": p.theme, "data-bars": p.bars, "data-aero": String(p.aero) };
}
