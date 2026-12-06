import { describe, expect, it } from "vitest";
import type { Entry } from "../api/types";
import {
  elapsedSeconds,
  entryLabel,
  formatDuration,
  sinceLabel,
  splitRunning,
  startAt,
  stopAt,
} from "./timers";

// Local times on purpose (new Date(y, m, d, h, min)): the helpers speak the person's clock,
// so the tests hold in any time zone.
const local = (d: number, h: number, min: number): Date => new Date(2026, 11, d, h, min);

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: "e1",
  kind: "task",
  start: local(6, 9, 14).toISOString(),
  stop: null,
  task_id: null,
  task_title: null,
  project: null,
  note: null,
  running: true,
  seconds: 0,
  ...over,
});

describe("formatDuration", () => {
  it("is calm: minutes, never seconds", () => {
    expect(formatDuration(0)).toBe("< 1 min");
    expect(formatDuration(59)).toBe("< 1 min");
    expect(formatDuration(60)).toBe("1 min");
    expect(formatDuration(45 * 60 + 59)).toBe("45 min");
    expect(formatDuration(3600)).toBe("1 h");
    expect(formatDuration(3600 + 5 * 60)).toBe("1 h 5 min");
    expect(formatDuration(26 * 3600)).toBe("26 h");
  });

  it("treats a negative value as nothing", () => {
    expect(formatDuration(-5)).toBe("< 1 min");
  });
});

describe("elapsedSeconds", () => {
  it("counts from the start to now, never below zero", () => {
    const e = entry();
    expect(elapsedSeconds(e, local(6, 10, 14).getTime())).toBe(3600);
    expect(elapsedSeconds(e, local(6, 9, 0).getTime())).toBe(0);
  });

  it("uses the stop of a stopped entry", () => {
    const e = entry({ stop: local(6, 9, 44).toISOString(), running: false });
    expect(elapsedSeconds(e, local(6, 23, 0).getTime())).toBe(30 * 60);
  });
});

describe("sinceLabel", () => {
  it("shows the clock time today, 'yesterday' or the date further back", () => {
    const now = local(6, 15, 0);
    expect(sinceLabel(local(6, 9, 14).toISOString(), now)).toBe("09:14");
    expect(sinceLabel(local(5, 22, 10).toISOString(), now)).toBe("yesterday 22:10");
    expect(sinceLabel(local(3, 8, 5).toISOString(), now)).toBe("3 Dec 08:05");
  });
});

describe("entryLabel", () => {
  it("prefers the task, then the project, then says nothing is attached", () => {
    expect(entryLabel(entry({ task_title: "Plant tomatoes", project: "garden" }))).toBe(
      "Plant tomatoes",
    );
    expect(entryLabel(entry({ project: "kitchen" }))).toBe("kitchen");
    expect(entryLabel(entry())).toBe("Nothing attached yet");
  });

  it("shows a project by its title when given one", () => {
    const titles = new Map([["kitchen", "Home · kitchen"]]);
    expect(entryLabel(entry({ project: "kitchen" }), (k) => titles.get(k) ?? k)).toBe(
      "Home · kitchen",
    );
  });

  it("calls the session timer by its name", () => {
    expect(entryLabel(entry({ kind: "session" }))).toBe("Session");
  });
});

describe("splitRunning", () => {
  it("puts the session apart and keeps timers oldest first", () => {
    const a = entry({ id: "a", start: local(6, 10, 0).toISOString() });
    const b = entry({ id: "b", start: local(6, 9, 0).toISOString() });
    const s = entry({ id: "s", kind: "session" });
    const { session, timers } = splitRunning([a, s, b]);
    expect(session?.id).toBe("s");
    expect(timers.map((t) => t.id)).toEqual(["b", "a"]);
  });

  it("has no session when none runs", () => {
    expect(splitRunning([entry()]).session).toBeNull();
  });
});

describe("stopAt", () => {
  const e = entry(); // started today 09:14
  const now = local(6, 15, 0);

  it("turns a clock time today into an instant", () => {
    expect(stopAt("12:30", e, now)).toEqual({ ok: local(6, 12, 30).toISOString() });
  });

  it("takes a time later than now as yesterday's (a timer left overnight)", () => {
    const overnight = entry({ start: local(5, 21, 0).toISOString() });
    expect(stopAt("23:40", overnight, now)).toEqual({ ok: local(5, 23, 40).toISOString() });
  });

  it("refuses a time before the start, saying when it started", () => {
    expect(stopAt("08:00", e, now)).toEqual({ error: "That's before it started (09:14)." });
  });

  it("a time later than now on a timer from today: not yet, not 'before it started' (Lucas, 6 dec)", () => {
    // started 14:53, now 14:54, typed 14:57: yesterday 14:57 is before the start, so it can
    // only mean today, which hasn't come yet
    const fresh = entry({ start: local(6, 14, 53).toISOString() });
    expect(stopAt("14:57", fresh, local(6, 14, 54))).toEqual({
      error: "14:57 hasn't come yet (it's 14:54). Pick a time up to now.",
    });
  });

  it("refuses text that is not a clock time", () => {
    for (const bad of ["", "25:00", "9", "12:60", "noon"]) {
      expect(stopAt(bad, e, now)).toEqual({ error: "Pick a time like 17:30." });
    }
  });
});

describe("startAt (Lucas, 6 dec: a 'Started at' field)", () => {
  const e = entry(); // started today 09:14
  const now = local(6, 15, 0);

  it("moves the start earlier, today", () => {
    expect(startAt("08:30", e, now)).toEqual({ ok: local(6, 8, 30).toISOString() });
  });

  it("moves the start later, up to now", () => {
    expect(startAt("10:00", e, now)).toEqual({ ok: local(6, 10, 0).toISOString() });
    expect(startAt("15:00", e, now)).toEqual({ ok: local(6, 15, 0).toISOString() });
  });

  it("refuses a time not come yet on a timer from today", () => {
    expect(startAt("15:30", e, now)).toEqual({
      error: "15:30 hasn't come yet (it's 15:00). Pick a time up to now.",
    });
  });

  it("takes a later time as yesterday's for a timer running since before today", () => {
    const overnight = entry({ start: local(5, 21, 0).toISOString() });
    expect(startAt("20:15", overnight, now)).toEqual({ ok: local(5, 20, 15).toISOString() });
    expect(startAt("07:00", overnight, now)).toEqual({ ok: local(6, 7, 0).toISOString() });
  });

  it("says nothing changes when it is the same minute", () => {
    const withSeconds = entry({ start: new Date(2026, 11, 6, 9, 14, 37).toISOString() });
    expect(startAt("09:14", withSeconds, now)).toEqual({ same: true });
  });

  it("refuses text that is not a clock time", () => {
    for (const bad of ["", "24:00", "7", "noon"]) {
      expect(startAt(bad, e, now)).toEqual({ error: "Pick a time like 09:00." });
    }
  });
});
