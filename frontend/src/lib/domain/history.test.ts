import { describe, expect, it } from "vitest";
import type { Entry, Spent } from "../api/types";
import {
  byDayGroups,
  dayTotals,
  filterRange,
  monthOf,
  rangeLabel,
  shiftRange,
  weekDays,
  weekOf,
} from "./history";

const local = (d: number, h: number, min = 0, month = 11): Date => new Date(2026, month, d, h, min);
const iso = (d: number, h: number, min = 0, month = 11): string =>
  local(d, h, min, month).toISOString();

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: "e",
  kind: "task",
  start: iso(2, 9),
  stop: iso(2, 10),
  task_id: null,
  task_title: null,
  project: null,
  note: null,
  running: false,
  seconds: 3600,
  ...over,
});

describe("weekOf / monthOf", () => {
  it("runs Monday to Sunday", () => {
    // Sun 6 Dec 2026 belongs to the week of Mon 30 Nov
    expect(weekOf(local(6, 23))).toEqual({ span: "week", start: "2026-11-30", end: "2026-12-06" });
    expect(weekOf(local(7, 0))).toEqual({ span: "week", start: "2026-12-07", end: "2026-12-13" });
    expect(weekOf(local(30, 12, 0, 10))).toEqual({
      span: "week",
      start: "2026-11-30",
      end: "2026-12-06",
    });
  });

  it("takes a whole calendar month", () => {
    expect(monthOf(local(6, 12))).toEqual({
      span: "month",
      start: "2026-12-01",
      end: "2026-12-31",
    });
    expect(monthOf(local(10, 12, 0, 1))).toEqual({
      span: "month",
      start: "2026-02-01",
      end: "2026-02-28",
    });
  });
});

describe("shiftRange / rangeLabel / weekDays", () => {
  it("moves a week or a month at a time, across years", () => {
    const week = weekOf(local(6, 12));
    expect(shiftRange(week, -1)).toEqual({ span: "week", start: "2026-11-23", end: "2026-11-29" });
    expect(shiftRange(week, 5)).toEqual({ span: "week", start: "2027-01-04", end: "2027-01-10" });
    const month = monthOf(local(6, 12));
    expect(shiftRange(month, 1)).toEqual({ span: "month", start: "2027-01-01", end: "2027-01-31" });
  });

  it("names the range in plain words", () => {
    expect(rangeLabel(weekOf(local(6, 12)))).toBe("30 Nov – 6 Dec 2026");
    expect(rangeLabel(shiftRange(weekOf(local(6, 12)), 4))).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(rangeLabel(monthOf(local(6, 12)))).toBe("December 2026");
  });

  it("lists every day of the range with its time, zero included", () => {
    const days = weekDays(weekOf(local(6, 12)), { "2026-12-02": 5400 });
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ date: "2026-11-30", label: "Mon 30", seconds: 0 });
    expect(days[2]).toEqual({ date: "2026-12-02", label: "Wed 2", seconds: 5400 });
  });
});

describe("byDayGroups", () => {
  it("groups by the local day an entry started, newest day and entry first", () => {
    const a = entry({ id: "a", start: iso(2, 9), stop: iso(2, 10) });
    const b = entry({ id: "b", start: iso(2, 14), stop: iso(2, 15) });
    const c = entry({ id: "c", start: iso(4, 8), stop: iso(4, 9) });
    const groups = byDayGroups([a, b, c]);
    expect(groups.map((g) => [g.date, g.label, g.entries.map((e) => e.id)])).toEqual([
      ["2026-12-04", "Fri 4 Dec", ["c"]],
      ["2026-12-02", "Wed 2 Dec", ["b", "a"]],
    ]);
  });
});

describe("filterRange", () => {
  const spent: Spent = {
    tasks: 9000,
    session: 7200,
    by_task: { t1: 3600, t2: 1800 },
    by_project: { garden: 5400, kitchen: 1800 },
  };
  const entries = [
    entry({ id: "1", task_id: "t1", project: "garden" }),
    entry({ id: "2", task_id: "t2", project: "garden" }),
    entry({ id: "3", project: "kitchen" }),
    entry({ id: "4" }),
    entry({ id: "s", kind: "session" }),
  ];

  it("keeps everything without a filter", () => {
    expect(filterRange(entries, spent, null)).toEqual({ entries, spent });
  });

  it("keeps one project's entries and totals, the session apart", () => {
    const out = filterRange(entries, spent, "garden");
    expect(out.entries.map((e) => e.id)).toEqual(["1", "2"]);
    expect(out.spent).toEqual({
      tasks: 5400,
      session: 0,
      by_task: { t1: 3600, t2: 1800 },
      by_project: { garden: 5400 },
    });
  });
});

describe("dayTotals", () => {
  const range = { span: "week" as const, start: "2026-11-30", end: "2026-12-06" };

  it("sums task time per local day, split at midnight, clipped to the range", () => {
    const out = dayTotals(
      [
        entry({ start: iso(2, 9), stop: iso(2, 10) }),
        entry({ start: iso(2, 23), stop: iso(3, 1) }),
        entry({ start: iso(29, 23, 0, 10), stop: iso(30, 1, 0, 10) }),
        entry({ kind: "session", start: iso(4, 9), stop: iso(4, 12) }),
      ],
      local(6, 12),
      range,
    );
    expect(out).toEqual({ "2026-12-02": 7200, "2026-12-03": 3600, "2026-11-30": 3600 });
  });

  it("counts a running entry up to now", () => {
    const out = dayTotals(
      [entry({ start: iso(6, 9), stop: null, running: true })],
      local(6, 9, 30),
      range,
    );
    expect(out).toEqual({ "2026-12-06": 1800 });
  });
});
