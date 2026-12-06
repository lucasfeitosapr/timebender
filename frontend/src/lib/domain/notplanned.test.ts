import { describe, expect, it } from "vitest";
import type { Task } from "../api/types";
import { toDay } from "./dates";
import { editMarks, isUndated, notPlannedGroups, parseViewPrefs, rowTasks } from "./notplanned";

let n = 0;
const task = (over: Partial<Task>): Task => ({
  id: `t${n++}`,
  title: "t",
  project: "p",
  status: "todo",
  status_raw: "todo",
  start: null,
  end: null,
  estimate_minutes: null,
  updated: null,
  rev: "r",
  ...over,
});

describe("isUndated", () => {
  it("is undated only without start and without end", () => {
    expect(isUndated(task({}))).toBe(true);
    expect(isUndated(task({ start: "2026-12-01" }))).toBe(false);
    expect(isUndated(task({ end: "2026-12-01" }))).toBe(false);
  });
});

describe("rowTasks", () => {
  const dated = task({ start: "2026-12-01", end: "2026-12-02" });
  const undated = task({});

  it("keeps every task when the list is off", () => {
    expect(rowTasks([dated, undated], false)).toEqual([dated, undated]);
  });

  it("drops undated tasks when they live in the list", () => {
    expect(rowTasks([dated, undated], true)).toEqual([dated]);
  });
});

describe("notPlannedGroups", () => {
  const a1 = task({ project: "a", title: "a1" });
  const a2 = task({ project: "a", title: "a2", status: "done" });
  const aDated = task({ project: "a", start: "2026-12-01" });
  const b1 = task({ project: "b", title: "b1", status: "blocked" });
  const orphan = task({ project: null, title: "o" });
  const byProject = new Map<string | null, Task[]>([
    ["a", [a1, a2, aDated]],
    ["b", [b1]],
    ["c", [task({ project: "c", start: "2026-12-01" })]],
    [null, [orphan]],
  ]);

  it("follows the sidebar order, splits open from done, skips projects with none", () => {
    expect(notPlannedGroups(["b", "c", "a"], byProject)).toEqual([
      { key: "b", open: [b1], done: 0 },
      { key: "a", open: [a1], done: 1 },
      { key: null, open: [orphan], done: 0 },
    ]);
  });

  it("keeps a project whose undated tasks are all done (to show the hidden count)", () => {
    const only = new Map<string | null, Task[]>([["a", [a2]]]);
    expect(notPlannedGroups(["a"], only)).toEqual([{ key: "a", open: [], done: 1 }]);
  });
});

describe("editMarks", () => {
  const w = { first: toDay("2026-12-01") as number, last: toDay("2026-12-31") as number };

  it("counts last-edited days of undated tasks inside the window, by column", () => {
    const tasks = [
      task({ updated: "2026-12-03" }),
      task({ updated: "2026-12-03" }),
      task({ updated: "2026-12-04" }),
      task({ updated: "2026-11-30" }), // outside
      task({ updated: null }),
      task({ updated: "2026-12-03", start: "2026-12-01" }), // dated: not a marker
    ];
    expect(editMarks(tasks, w)).toEqual([
      { col: 2, count: 2 },
      { col: 3, count: 1 },
    ]);
  });
});

describe("parseViewPrefs", () => {
  it("defaults: calendar, list on, last-edited markers off, done closed, nothing collapsed", () => {
    for (const raw of [null, "", "x", "[]", { notPlanned: "yes", mode: "kanban" }]) {
      expect(parseViewPrefs(raw)).toEqual({
        mode: "calendar",
        notPlanned: true,
        lastEdited: false,
        listCollapsed: [],
        boardDoneOpen: false,
        boardCollapsed: [],
        todayOpen: false,
        historySpan: "week",
        dropLength: "day",
        calendarZoom: "month",
      });
    }
  });

  it("keeps valid saved values", () => {
    const raw = JSON.stringify({
      mode: "board",
      notPlanned: false,
      lastEdited: true,
      listCollapsed: ["a", 1],
      boardDoneOpen: true,
      boardCollapsed: ["todo/a", null],
      todayOpen: true,
    });
    expect(parseViewPrefs(raw)).toEqual({
      mode: "board",
      notPlanned: false,
      lastEdited: true,
      listCollapsed: ["a"],
      boardDoneOpen: true,
      boardCollapsed: ["todo/a"],
      todayOpen: true,
      historySpan: "week",
      dropLength: "day",
      calendarZoom: "month",
    });
  });

  it("knows the History tab (06b), and its span: week by default, or month", () => {
    expect(parseViewPrefs({ mode: "history" })).toMatchObject({
      mode: "history",
      historySpan: "week",
    });
    expect(parseViewPrefs({ historySpan: "month" }).historySpan).toBe("month");
    expect(parseViewPrefs({ historySpan: "year" }).historySpan).toBe("week");
  });

  it("knows how long a dropped task is (M3 step 05): one day by default, or start only", () => {
    expect(parseViewPrefs({}).dropLength).toBe("day");
    expect(parseViewPrefs({ dropLength: "start" }).dropLength).toBe("start");
    expect(parseViewPrefs({ dropLength: "week" }).dropLength).toBe("day");
  });

  it("knows the calendar's zoom (M3 step 06c): a month by default, 2 weeks or a week", () => {
    expect(parseViewPrefs({}).calendarZoom).toBe("month");
    expect(parseViewPrefs({ calendarZoom: "week" }).calendarZoom).toBe("week");
    expect(parseViewPrefs({ calendarZoom: "2weeks" }).calendarZoom).toBe("2weeks");
    expect(parseViewPrefs({ calendarZoom: "year" }).calendarZoom).toBe("month");
  });

  it("reads prefs saved before the board existed, board fields at their defaults", () => {
    const old = JSON.stringify({ notPlanned: false, lastEdited: true, listCollapsed: [] });
    expect(parseViewPrefs(old)).toMatchObject({
      mode: "calendar",
      notPlanned: false,
      boardDoneOpen: false,
      boardCollapsed: [],
      todayOpen: false,
    });
  });
});
