// Pinned timers (step 06b): kept in this browser's storage, like the view prefs.
// Components read from here; the only place that stores pins.
import type { Entry } from "../api/types";
import { parsePins, pinKey, pinOf, togglePin, type Pin } from "../domain/pins";

const STORAGE_KEY = "timebender.pins.v1";

function load(): Pin[] {
  try {
    return parsePins(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

export const pins: { list: Pin[] } = $state({ list: load() });

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pins.list));
  } catch {
    // not fatal: the pins just won't survive a reload
  }
}

/** Pin what this entry is about, or unpin it. */
export function togglePinFor(entry: Entry): void {
  const pin = pinOf(entry);
  if (!pin) return;
  pins.list = togglePin(pins.list, pin);
  save();
}

export function unpin(pin: Pin): void {
  pins.list = togglePin(pins.list, pin);
  save();
}

export function isPinned(entry: Entry): boolean {
  const pin = pinOf(entry);
  if (!pin) return false;
  const key = pinKey(pin);
  return pins.list.some((p) => pinKey(p) === key);
}
