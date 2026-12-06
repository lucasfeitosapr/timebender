import { describe, expect, it } from "vitest";
import type { Entry, Task } from "../api/types";
import {
  attachGroups,
  bodyOf,
  choiceOf,
  runningFor,
  runningOnProject,
  runningTaskIds,
} from "./attach";

const task = (id: string, project: string | null, status: Task["status"] = "todo"): Task => ({
  id,
  title: id.toUpperCase(),
  project,
  status,
  status_raw: null,
  start: null,
  end: null,
  estimate_minutes: null,
  updated: null,
  rev: "r",
});

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: "e",
  kind: "task",
  start: "2026-12-06T09:00:00Z",
  stop: null,
  task_id: null,
  task_title: null,
  project: null,
  note: null,
  running: true,
  seconds: 0,
  ...over,
});

describe("attachGroups", () => {
  const titles = new Map([
    ["garden", "Garden"],
    ["kitchen", "Kitchen"],
  ]);
  const tasks = [
    task("a", "garden"),
    task("b", "kitchen"),
    task("c", "garden", "done"),
    task("d", null),
  ];

  it("follows the sidebar order, open tasks only, no-project tasks last", () => {
    const groups = attachGroups(["kitchen", "garden"], tasks, titles);
    expect(groups.map((g) => [g.key, g.title, g.tasks.map((t) => t.id)])).toEqual([
      ["kitchen", "Kitchen", ["b"]],
      ["garden", "Garden", ["a"]],
      [null, "No project", ["d"]],
    ]);
  });

  it("keeps the attached task even when it is done", () => {
    const groups = attachGroups(["garden"], tasks, titles, "c");
    expect(groups[0]?.tasks.map((t) => t.id)).toEqual(["a", "c"]);
  });

  it("lists a project with no open task, so time can go to the project alone", () => {
    const groups = attachGroups(["garden"], [task("c", "garden", "done")], titles);
    expect(groups).toEqual([{ key: "garden", title: "Garden", tasks: [] }]);
  });
});

describe("choiceOf / bodyOf", () => {
  it("round-trips task, project-only and nothing", () => {
    const cases: [Partial<Entry>, string][] = [
      [{ task_id: "cards/x.md", project: "garden" }, "task:cards/x.md"],
      [{ project: "garden" }, "project:garden"],
      [{}, "none"],
    ];
    for (const [over, choice] of cases) expect(choiceOf(entry(over))).toBe(choice);
    expect(bodyOf("task:cards/x.md")).toEqual({ task_id: "cards/x.md" });
    expect(bodyOf("project:garden")).toEqual({ project: "garden" });
    expect(bodyOf("none")).toEqual({});
  });

  it("keeps a colon inside a task path", () => {
    expect(bodyOf("task:cards/a:b.md")).toEqual({ task_id: "cards/a:b.md" });
  });
});

describe("runningFor", () => {
  it("finds the newest running timer on a task, never a session", () => {
    const old = entry({ id: "old", task_id: "t", start: "2026-12-06T08:00:00Z" });
    const recent = entry({ id: "new", task_id: "t", start: "2026-12-06T10:00:00Z" });
    const other = entry({ id: "o", task_id: "u" });
    expect(runningFor("t", [old, other, recent])?.id).toBe("new");
    expect(runningFor("v", [old, other])).toBeNull();
  });
});

describe("runningTaskIds (T18 b)", () => {
  it("lists each task with a running timer once; project-only and stopped ones don't count", () => {
    const ids = runningTaskIds([
      entry({ id: "a", task_id: "t" }),
      entry({ id: "b", task_id: "t" }),
      entry({ id: "c", task_id: "u", stop: "2026-12-06T11:00:00Z" }),
      entry({ id: "d", project: "p" }),
      entry({ id: "s", kind: "session" }),
    ]);
    expect([...ids]).toEqual(["t"]);
  });
});

describe("runningOnProject", () => {
  it("finds the newest running timer on the project alone, not on one of its tasks", () => {
    const old = entry({ id: "old", project: "p", start: "2026-12-06T08:00:00Z" });
    const recent = entry({ id: "new", project: "p", start: "2026-12-06T10:00:00Z" });
    const onTask = entry({ id: "t", project: "p", task_id: "cards/x.md" });
    expect(runningOnProject("p", [old, onTask, recent])?.id).toBe("new");
    expect(runningOnProject("p", [onTask])).toBeNull();
  });
});
