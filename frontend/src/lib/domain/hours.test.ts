import { describe, expect, it } from "vitest";
import type { Entry } from "../api/types";
import { toDay } from "./dates";
import { blockLabel, dayFraction, hourTicks, isHourly, workedBlocks } from "./hours";

const at = (d: number, h: number, m = 0): string => new Date(2026, 11, d, h, m).toISOString();
const DEC7 = toDay("2026-12-07") ?? 0;
const WEEK = { first: DEC7, last: DEC7 + 6 };

let n = 0;
function entry(start: string, stop: string | null, over: Partial<Entry> = {}): Entry {
  n += 1;
  return {
    id: `e${n}`,
    kind: "task",
    start,
    stop,
    task_id: "t1",
    task_title: "Build a trellis",
    project: "home",
    note: null,
    running: stop === null,
    seconds: 0,
    ...over,
  };
}

describe("isHourly / hourTicks: which zooms get the hour ruler", () => {
  it("Week and Day; not Month or 2 weeks", () => {
    expect(isHourly("week")).toBe(true);
    expect(isHourly("day")).toBe(true);
    expect(isHourly("2weeks")).toBe(false);
    expect(isHourly("month")).toBe(false);
  });

  it("a week labels every 6 h; a day every 3 h with a line each hour", () => {
    expect(hourTicks("week")).toEqual({ every: 6, labels: [0, 6, 12, 18] });
    expect(hourTicks("day")).toEqual({ every: 1, labels: [0, 3, 6, 9, 12, 15, 18, 21] });
  });
});

describe("dayFraction: how far into its local day an instant is", () => {
  it("midnight 0, noon 0.5, 18:00 0.75", () => {
    expect(dayFraction(Date.parse(at(7, 0)))).toBe(0);
    expect(dayFraction(Date.parse(at(7, 12)))).toBe(0.5);
    expect(dayFraction(Date.parse(at(7, 18)))).toBe(0.75);
  });
});

describe("workedBlocks: each entry as a block at its hours, in window columns", () => {
  it("an entry inside a day", () => {
    const b = workedBlocks([entry(at(8, 9), at(8, 12))], Date.parse(at(9, 0)), WEEK);
    expect(b.get("t1")).toEqual([
      {
        from: 1.375,
        to: 1.5,
        start: Date.parse(at(8, 9)),
        stop: Date.parse(at(8, 12)),
        running: false,
      },
    ]);
  });

  it("split at local midnight", () => {
    const b = workedBlocks([entry(at(8, 22), at(9, 2))], Date.parse(at(10, 0)), WEEK);
    expect(b.get("t1")?.map((x) => [x.from, x.to])).toEqual([
      [1 + 22 / 24, 2],
      [2, 2 + 2 / 24],
    ]);
  });

  it("a running entry grows to now", () => {
    const b = workedBlocks([entry(at(9, 10), null)], Date.parse(at(9, 16)), WEEK);
    expect(b.get("t1")).toEqual([
      {
        from: 2 + 10 / 24,
        to: 2 + 16 / 24,
        start: Date.parse(at(9, 10)),
        stop: Date.parse(at(9, 16)),
        running: true,
      },
    ]);
  });

  it("only the window's days; the session timer and entries without a task left out", () => {
    const b = workedBlocks(
      [
        entry(at(6, 9), at(6, 10)),
        entry(at(7, 9), at(7, 10), { kind: "session", task_id: null }),
        entry(at(7, 11), at(7, 12), { task_id: null }),
        entry(at(13, 23), at(14, 1), { task_id: "t2" }),
      ],
      Date.parse(at(15, 0)),
      WEEK,
    );
    expect([...b.keys()]).toEqual(["t2"]);
    expect(b.get("t2")?.map((x) => [x.from, x.to])).toEqual([[6 + 23 / 24, 7]]);
  });
});

describe("blockLabel", () => {
  it("day, clock times and length; running says so", () => {
    expect(
      blockLabel({
        from: 0,
        to: 0,
        start: Date.parse(at(8, 9, 5)),
        stop: Date.parse(at(8, 11, 35)),
        running: false,
      }),
    ).toBe("Tue 8 Dec, 09:05–11:35 · 2 h 30 min");
    expect(
      blockLabel({
        from: 0,
        to: 0,
        start: Date.parse(at(8, 9)),
        stop: Date.parse(at(8, 9, 40)),
        running: true,
      }),
    ).toBe("Tue 8 Dec, 09:00–now · 40 min");
  });
});
