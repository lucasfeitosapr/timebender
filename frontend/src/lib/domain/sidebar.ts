// Sidebar logic: project order, project colors (pinned hues, families, resting), and
// validation of the saved prefs. Pure and framework-free (sidebar.test.ts).
// Rules: vault decision 2026-12-05-timebender-look, "Scaling the palette" and
// "Family shades"; docs/THEMING.md, "Project palette".
import type { Task } from "../api/types";
import { PROJECT_HUES, type ProjectHue } from "./palette";

/** Shade tier inside a family: 0 deep, 1 base, 2 light. Solo projects are base. */
export type Tier = 0 | 1 | 2;
const TIERS: readonly Tier[] = [0, 1, 2];

export interface Pin {
  hue: ProjectHue;
  tier: Tier;
}

/** Colors follow the project forever, never its position (rule b). */
export interface Pins {
  /** family prefix → hue */
  families: Record<string, ProjectHue>;
  /** project key → hue and tier */
  projects: Record<string, Pin>;
}

export const EMPTY_PINS: Readonly<Pins> = Object.freeze({ families: {}, projects: {} });

export interface SidebarPrefs {
  /** Project keys in the user's order. Unknown keys are ignored on read. */
  order: string[];
  /** Keys of collapsed projects. Projects start expanded. */
  collapsed: string[];
  pins: Pins;
}

/** Saved order first (keys that still exist), then new projects in their incoming order. */
export function orderProjects(keys: readonly string[], saved: readonly string[]): string[] {
  const present = new Set(keys);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const key of [...saved, ...keys]) {
    if (present.has(key) && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

/** Move `key` to `toIndex` (clamped). Unknown keys leave the order unchanged. */
export function moveKey(order: readonly string[], key: string, toIndex: number): string[] {
  const from = order.indexOf(key);
  if (from === -1) return [...order];
  const rest = order.filter((k) => k !== key);
  const at = Math.max(0, Math.min(rest.length, Math.trunc(toIndex)));
  rest.splice(at, 0, key);
  return rest;
}

/** The family prefix (before the first "-") if at least two projects share it. */
export function familyOf(key: string, keys: readonly string[]): string | null {
  const dash = key.indexOf("-");
  if (dash <= 0) return null;
  const prefix = key.slice(0, dash + 1);
  const members = keys.filter((k) => k.startsWith(prefix));
  return members.length >= 2 ? prefix.slice(0, -1) : null;
}

/**
 * Pin a hue (and tier) for every project that has none yet, in list order.
 * Existing pins never change, and pins of removed projects are kept (they may return).
 * Past the seventh hue a project stays unpinned and shows the neutral color.
 */
export function pinColors(keys: readonly string[], pins: Readonly<Pins>): Pins {
  const families = { ...pins.families };
  const projects = { ...pins.projects };

  const used = (): Set<ProjectHue> =>
    new Set<ProjectHue>([...Object.values(families), ...Object.values(projects).map((p) => p.hue)]);
  const nextFree = (): ProjectHue | undefined => {
    const taken = used();
    return PROJECT_HUES.find((h) => !taken.has(h));
  };

  for (const key of keys) {
    if (projects[key]) continue;
    const family = familyOf(key, keys);
    if (family === null) {
      const hue = nextFree();
      if (hue) projects[key] = { hue, tier: 1 };
      continue;
    }
    const prefix = `${family}-`;
    const memberPins = Object.entries(projects)
      .filter(([k]) => k.startsWith(prefix))
      .map(([, p]) => p);
    const hue = families[family] ?? memberPins[0]?.hue ?? nextFree();
    if (!hue) continue;
    families[family] = hue;
    const usedTiers = new Set(memberPins.filter((p) => p.hue === hue).map((p) => p.tier));
    const tier = TIERS.find((t) => !usedTiers.has(t)) ?? TIERS[memberPins.length % 3] ?? 1;
    projects[key] = { hue, tier };
  }
  return { families, projects };
}

/** CSS color for a pin. Tiers are mixes of the hue token, so themes can restyle them. */
export function pinColor(pin: Pin | undefined, resting = false): string {
  if (!pin || resting) return "var(--project-rest)";
  const base = `var(--project-${pin.hue})`;
  if (pin.tier === 0) return `color-mix(in srgb, ${base} 78%, black)`;
  if (pin.tier === 2) return `color-mix(in srgb, ${base} 70%, white)`;
  return base;
}

/** A project with no open task rests: it turns neutral so active ones stand out (rule c). */
export function isResting(tasks: readonly Task[]): boolean {
  return tasks.every((t) => t.status === "done");
}

// ---------------------------------------------------------------- prefs validation

const isString = (v: unknown): v is string => typeof v === "string";
const isHue = (v: unknown): v is ProjectHue => PROJECT_HUES.includes(v as ProjectHue);
const isTier = (v: unknown): v is Tier => TIERS.includes(v as Tier);
const asRecord = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isString) : []);

/** Accepts anything (stored JSON, objects, garbage) and always returns valid prefs. */
export function parseSidebarPrefs(raw: unknown): SidebarPrefs {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = undefined;
    }
  }
  const obj = asRecord(data);
  const pinsRaw = asRecord(obj.pins);

  const families: Record<string, ProjectHue> = {};
  for (const [k, v] of Object.entries(asRecord(pinsRaw.families))) if (isHue(v)) families[k] = v;

  const projects: Record<string, Pin> = {};
  for (const [k, v] of Object.entries(asRecord(pinsRaw.projects))) {
    const p = asRecord(v);
    if (isHue(p.hue) && isTier(p.tier)) projects[k] = { hue: p.hue, tier: p.tier };
  }

  return {
    order: strings(obj.order),
    collapsed: strings(obj.collapsed),
    pins: { families, projects },
  };
}
