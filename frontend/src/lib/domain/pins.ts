// Pinned timers (milestone 2, step 06b): what Lucas is working on these days stays in the
// strip after it stops, one ▶ away from running again; unpinned when done. A pin is about a
// task, else a project, else a note (never "nothing", never the session). Pure (pins.test.ts).
import type { Entry, StartBody } from "../api/types";

export interface Pin {
  task_id: string | null;
  project: string | null;
  /** Only part of what a pin is about when there is no task and no project. */
  note: string | null;
  /** Shown in the strip: the task title, the project key or the note. */
  label: string;
}

/** What an entry is about, as a pin; null when it is about nothing or is the session. */
export function pinOf(entry: Entry): Pin | null {
  if (entry.kind !== "task") return null;
  if (entry.task_id) {
    return {
      task_id: entry.task_id,
      project: entry.project,
      note: null,
      label: entry.task_title ?? entry.task_id,
    };
  }
  if (entry.project)
    return { task_id: null, project: entry.project, note: null, label: entry.project };
  const note = entry.note?.trim();
  if (note) return { task_id: null, project: null, note, label: note };
  return null;
}

/** Two pins about the same thing share a key. */
export function pinKey(pin: Pin): string {
  if (pin.task_id) return `task:${pin.task_id}`;
  if (pin.project) return `project:${pin.project}`;
  return `note:${pin.note ?? ""}`;
}

export function togglePin(pins: readonly Pin[], pin: Pin): Pin[] {
  const key = pinKey(pin);
  return pins.some((p) => pinKey(p) === key)
    ? pins.filter((p) => pinKey(p) !== key)
    : [...pins, pin];
}

/** The body that starts a timer on what the pin is about. */
export function startBodyOf(pin: Pin): StartBody {
  if (pin.task_id) return { task_id: pin.task_id };
  if (pin.project) return { project: pin.project };
  return { note: pin.note };
}

export interface StripRow {
  /** The running entry, or null for a pin waiting to be started. */
  entry: Entry | null;
  /** The pin this row belongs to, if any. */
  pin: Pin | null;
}

/** Running timers first (each with its pin, if pinned), then pins not running, in pin order. */
export function stripRows(pins: readonly Pin[], running: readonly Entry[]): StripRow[] {
  const byKey = new Map(pins.map((p) => [pinKey(p), p]));
  const busy = new Set<string>();
  const rows: StripRow[] = running.map((e) => {
    const own = pinOf(e);
    const pin = own ? (byKey.get(pinKey(own)) ?? null) : null;
    if (pin) busy.add(pinKey(pin));
    return { entry: e, pin };
  });
  for (const p of pins) if (!busy.has(pinKey(p))) rows.push({ entry: null, pin: p });
  return rows;
}

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

/** Saved pins (localStorage), validated: bad or duplicate ones are dropped. */
export function parsePins(raw: unknown): Pin[] {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(data)) return [];
  const out: Pin[] = [];
  const seen = new Set<string>();
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const o = item as Record<string, unknown>;
    if (
      [o.task_id, o.project, o.note].some(
        (v) => v !== null && v !== undefined && typeof v !== "string",
      )
    )
      continue;
    const pin: Pin = {
      task_id: text(o.task_id),
      project: text(o.project),
      note: text(o.note),
      label: text(o.label) ?? "",
    };
    if (!pin.task_id && !pin.project && !pin.note) continue;
    const key = pinKey(pin);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(pin);
  }
  return out;
}
