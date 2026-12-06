import { describe, expect, it } from "vitest";
import type { Task } from "../api/types";
import { boardColumns, boardGroupKey, statusLabel } from "./board";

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

describe("statusLabel", () => {
  it("names each column in calm words; blocked reads as on hold", () => {
    expect(statusLabel("todo")).toBe("To do");
    expect(statusLabel("in-progress")).toBe("In progress");
    expect(statusLabel("blocked")).toBe("On hold");
    expect(statusLabel("done")).toBe("Done");
    expect(statusLabel("other")).toBe("Other");
  });
});

describe("boardColumns", () => {
  it("always shows the four known columns, in workflow order, even when empty", () => {
    const cols = boardColumns([], []);
    expect(cols.map((c) => c.status)).toEqual(["todo", "in-progress", "blocked", "done"]);
    expect(cols.every((c) => c.count === 0 && c.groups.length === 0)).toBe(true);
  });

  it("adds the other column only when some task has an unknown status", () => {
    const cols = boardColumns(["p"], [task({ status: "other", status_raw: "someday" })]);
    expect(cols.map((c) => c.status)).toEqual(["todo", "in-progress", "blocked", "done", "other"]);
    expect(cols[4]?.count).toBe(1);
  });

  it("groups each column by project in sidebar order, tasks without a project last", () => {
    const a = task({ project: "a" });
    const b = task({ project: "b" });
    const none = task({ project: null });
    const a2 = task({ project: "a" });
    const todo = boardColumns(["b", "a"], [a, none, b, a2])[0];
    expect(todo?.groups.map((g) => g.key)).toEqual(["b", "a", null]);
    expect(todo?.groups[1]?.tasks).toEqual([a, a2]);
    expect(todo?.count).toBe(4);
  });

  it("skips projects with nothing in that column", () => {
    const cols = boardColumns(
      ["a", "b"],
      [task({ project: "a", status: "done" }), task({ project: "b" })],
    );
    expect(cols[0]?.groups.map((g) => g.key)).toEqual(["b"]);
    expect(cols[3]?.groups.map((g) => g.key)).toEqual(["a"]);
  });

  it("shows dated and undated tasks alike: the board is about status, not time", () => {
    const cols = boardColumns(["p"], [task({ start: "2026-12-01" }), task({})]);
    expect(cols[0]?.count).toBe(2);
  });

  it("keeps a task whose project is missing from the order, after the ordered ones", () => {
    const stray = task({ project: "zzz" });
    const cols = boardColumns(["p"], [stray, task({ project: "p" })]);
    expect(cols[0]?.groups.map((g) => g.key)).toEqual(["p", "zzz"]);
  });
});

describe("boardGroupKey", () => {
  it("is unique per column and project, with no project as empty", () => {
    expect(boardGroupKey("todo", "a")).toBe("todo/a");
    expect(boardGroupKey("done", null)).toBe("done/");
    expect(boardGroupKey("todo", "a")).not.toBe(boardGroupKey("done", "a"));
  });
});
