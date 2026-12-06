import { describe, expect, it } from "vitest";
import type { Task } from "../api/types";
import { groupByProject } from "./group";

const task = (id: string, project: string | null): Task => ({
  id,
  title: id,
  project,
  status: "todo",
  status_raw: null,
  start: null,
  end: null,
  estimate_minutes: null,
  updated: null,
  rev: "r",
});

describe("groupByProject", () => {
  it("groups tasks by project key, keeping their order", () => {
    const groups = groupByProject([task("a", "x"), task("b", "y"), task("c", "x")]);
    expect(groups.get("x")?.map((t) => t.id)).toEqual(["a", "c"]);
    expect(groups.get("y")?.map((t) => t.id)).toEqual(["b"]);
  });

  it("puts tasks without a project under null", () => {
    expect(groupByProject([task("a", null)]).get(null)?.length).toBe(1);
  });
});
