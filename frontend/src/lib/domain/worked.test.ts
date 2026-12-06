import { describe, expect, it } from "vitest";
import type { Entry } from "../api/types";
import { toDay } from "./dates";
import { cellFill, FULL_DAY_SECONDS, workedCells, workedSummary } from "./worked";

// Local wall-clock instants, so the tests hold in any time zone.
const at = (d: number, h: number, m = 0): string => new Date(2026, 11, d, h, m).toISOString();
const DEC1 = toDay("2026-12-01") ?? 0;
const W = { first: DEC1, last: DEC1 + 30 };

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

describe("workedCells: logged time per task per day column", () => {
  it("sums a task's entries on the same day", () => {
    const cells = workedCells(
      [entry(at(3, 9), at(3, 10)), entry(at(3, 14), at(3, 14, 30))],
      Date.parse(at(6, 12)),
      W,
    );
    expect(cells.get("t1")).toEqual([{ col: 2, seconds: 5400, running: false }]);
  });

  it("splits an entry at local midnight", () => {
    const cells = workedCells([entry(at(4, 23), at(5, 1))], Date.parse(at(6, 12)), W);
    expect(cells.get("t1")).toEqual([
      { col: 3, seconds: 3600, running: false },
      { col: 4, seconds: 3600, running: false },
    ]);
  });

  it("a running entry counts up to now and marks its day as running", () => {
    const cells = workedCells([entry(at(6, 10), null)], Date.parse(at(6, 10, 45)), W);
    expect(cells.get("t1")).toEqual([{ col: 5, seconds: 2700, running: true }]);
  });

  it("keeps tasks apart; skips the session timer and entries without a task", () => {
    const cells = workedCells(
      [
        entry(at(2, 9), at(2, 10)),
        entry(at(2, 9), at(2, 11), { task_id: "t2" }),
        entry(at(2, 9), at(2, 12), { kind: "session", task_id: null }),
        entry(at(2, 13), at(2, 14), { task_id: null }),
      ],
      Date.parse(at(6, 12)),
      W,
    );
    expect([...cells.keys()].sort()).toEqual(["t1", "t2"]);
    expect(cells.get("t2")).toEqual([{ col: 1, seconds: 7200, running: false }]);
  });

  it("only days inside the window", () => {
    const cells = workedCells(
      [entry(new Date(2026, 10, 30, 23).toISOString(), at(1, 1))],
      Date.parse(at(6, 12)),
      W,
    );
    expect(cells.get("t1")).toEqual([{ col: 0, seconds: 3600, running: false }]);
  });

  it("columns in day order", () => {
    const cells = workedCells(
      [entry(at(9, 9), at(9, 10)), entry(at(2, 9), at(2, 10))],
      Date.parse(at(10, 12)),
      W,
    );
    expect(cells.get("t1")?.map((c) => c.col)).toEqual([1, 8]);
  });
});

describe("cellFill: how much of its column a day's piece fills", () => {
  it("grows with the time, full at FULL_DAY_SECONDS, never past it", () => {
    expect(cellFill(0)).toBe(0);
    expect(cellFill(FULL_DAY_SECONDS / 2)).toBe(0.5);
    expect(cellFill(FULL_DAY_SECONDS * 3)).toBe(1);
  });
});

describe("workedSummary: words for the bar's label", () => {
  it("total and days", () => {
    expect(
      workedSummary([
        { col: 1, seconds: 3600, running: false },
        { col: 4, seconds: 1800, running: true },
      ]),
    ).toBe("worked 1 h 30 min on 2 days this month, a timer running");
    expect(workedSummary([{ col: 1, seconds: 600, running: false }])).toBe(
      "worked 10 min on 1 day this month",
    );
  });

  it("nothing logged: empty", () => {
    expect(workedSummary([])).toBe("");
  });
});
