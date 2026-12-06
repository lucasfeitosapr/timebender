import { describe, expect, it } from "vitest";
import type { Entry } from "../api/types";
import { clockTime, liveSpent, newestFirst, pastEntryBody, retimeBody, spentList } from "./today";

// Local times on purpose: the helpers speak the person's clock, so tests hold in any zone.
const local = (d: number, h: number, min: number): Date => new Date(2026, 11, d, h, min);
const iso = (d: number, h: number, min: number): string => local(d, h, min).toISOString();

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: "e",
  kind: "task",
  start: iso(6, 9, 0),
  stop: iso(6, 10, 0),
  task_id: null,
  task_title: null,
  project: null,
  note: null,
  running: false,
  seconds: 3600,
  ...over,
});

const now = local(6, 15, 0);

describe("newestFirst / clockTime", () => {
  it("lists the latest start first", () => {
    const a = entry({ id: "a", start: iso(6, 8, 0) });
    const b = entry({ id: "b", start: iso(6, 11, 0) });
    expect(newestFirst([a, b]).map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("shows a clock time on the person's clock", () => {
    expect(clockTime(iso(6, 9, 5))).toBe("09:05");
  });
});

describe("retimeBody", () => {
  it("moves start and stop on the entry's own day", () => {
    expect(retimeBody(entry(), "08:30", "09:45", now)).toEqual({
      ok: { start: iso(6, 8, 30), stop: iso(6, 9, 45) },
    });
  });

  it("takes a stop before the start as the next day (an entry across midnight)", () => {
    const late = entry({ start: iso(5, 23, 0), stop: iso(6, 1, 0) });
    expect(retimeBody(late, "22:30", "01:15", now)).toEqual({
      ok: { start: iso(5, 22, 30), stop: iso(6, 1, 15) },
    });
  });

  it("changes only the start of a running entry", () => {
    const running = entry({ stop: null, running: true });
    expect(retimeBody(running, "08:50", "", now)).toEqual({ ok: { start: iso(6, 8, 50) } });
  });

  it("refuses bad text and times in the future", () => {
    expect(retimeBody(entry(), "8.30", "09:00", now)).toEqual({
      error: "Pick times like 17:30.",
    });
    expect(retimeBody(entry(), "09:00", "16:00", now)).toEqual({
      error: "That's in the future.",
    });
  });
});

describe("pastEntryBody", () => {
  it("builds an entry on the given day", () => {
    expect(pastEntryBody("2026-12-06", "07:00", "07:40", now)).toEqual({
      ok: { start: iso(6, 7, 0), stop: iso(6, 7, 40) },
    });
  });

  it("crosses midnight when the stop is earlier than the start", () => {
    expect(pastEntryBody("2026-12-05", "23:30", "00:20", now)).toEqual({
      ok: { start: iso(5, 23, 30), stop: iso(6, 0, 20) },
    });
  });

  it("refuses an empty entry, bad text and the future", () => {
    expect(pastEntryBody("2026-12-06", "07:00", "07:00", now)).toEqual({
      error: "Start and stop are the same.",
    });
    expect(pastEntryBody("2026-12-06", "7", "08:00", now)).toEqual({
      error: "Pick times like 17:30.",
    });
    expect(pastEntryBody("2026-12-06", "14:00", "16:00", now)).toEqual({
      error: "That's in the future.",
    });
  });
});

describe("spentList", () => {
  it("names each key and puts the most time first", () => {
    const names = new Map([["g", "Garden"]]);
    expect(spentList({ k: 600, g: 3600 }, (key) => names.get(key) ?? key)).toEqual([
      { key: "g", label: "Garden", seconds: 3600 },
      { key: "k", label: "k", seconds: 600 },
    ]);
  });
});

describe("liveSpent", () => {
  it("adds the time since the server answered to each running entry's totals", () => {
    const spent = { tasks: 600, session: 60, by_task: { t: 600 }, by_project: { p: 600 } };
    const running = [
      entry({ id: "a", task_id: "t", project: "p", stop: null, running: true }),
      entry({ id: "b", stop: null, running: true }),
      entry({ id: "s", kind: "session", stop: null, running: true }),
    ];
    expect(liveSpent(spent, running, 120)).toEqual({
      tasks: 600 + 240,
      session: 180,
      by_task: { t: 720 },
      by_project: { p: 720 },
    });
  });

  it("changes nothing when no time has passed", () => {
    const spent = { tasks: 1, session: 2, by_task: {}, by_project: {} };
    expect(liveSpent(spent, [entry({ stop: null, running: true })], 0)).toEqual(spent);
  });
});
