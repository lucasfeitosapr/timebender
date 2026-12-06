import { describe, expect, it } from "vitest";
import type { Task } from "../api/types";
import {
  EMPTY_PINS,
  familyOf,
  isResting,
  moveKey,
  orderProjects,
  parseSidebarPrefs,
  pinColors,
  type Pins,
} from "./sidebar";

const task = (status: Task["status"]): Task => ({
  id: `t-${status}-${Math.random()}`,
  title: "t",
  project: "p",
  status,
  status_raw: status,
  start: null,
  end: null,
  estimate_minutes: null,
  updated: null,
  rev: "r",
});

describe("orderProjects", () => {
  it("follows the saved order and appends new projects in their API order", () => {
    expect(orderProjects(["a", "b", "c", "d"], ["c", "a"])).toEqual(["c", "a", "b", "d"]);
  });

  it("drops saved keys that no longer exist", () => {
    expect(orderProjects(["a", "b"], ["gone", "b", "a"])).toEqual(["b", "a"]);
  });

  it("ignores duplicates in the saved order", () => {
    expect(orderProjects(["a", "b"], ["b", "b", "a"])).toEqual(["b", "a"]);
  });
});

describe("moveKey", () => {
  it("moves a key to a new index", () => {
    expect(moveKey(["a", "b", "c", "d"], "a", 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveKey(["a", "b", "c", "d"], "d", 0)).toEqual(["d", "a", "b", "c"]);
  });

  it("clamps the index to the list", () => {
    expect(moveKey(["a", "b", "c"], "a", 99)).toEqual(["b", "c", "a"]);
    expect(moveKey(["a", "b", "c"], "c", -5)).toEqual(["c", "a", "b"]);
  });

  it("returns the same order for an unknown key", () => {
    expect(moveKey(["a", "b"], "x", 0)).toEqual(["a", "b"]);
  });
});

describe("familyOf", () => {
  const keys = ["codecircuit", "alignerr-rcs", "alignerr-coat2-dc", "solo-one"];

  it("groups projects that share the prefix before the first dash", () => {
    expect(familyOf("alignerr-rcs", keys)).toBe("alignerr");
    expect(familyOf("alignerr-coat2-dc", keys)).toBe("alignerr");
  });

  it("is not a family when only one project has the prefix", () => {
    expect(familyOf("solo-one", keys)).toBeNull();
  });

  it("is not a family without a dash", () => {
    expect(familyOf("codecircuit", keys)).toBeNull();
  });
});

describe("pinColors", () => {
  it("pins hues in the fixed order for solo projects", () => {
    const pins = pinColors(["one", "two"], EMPTY_PINS);
    expect(pins.projects).toEqual({
      one: { hue: "orchid", tier: 1 },
      two: { hue: "lagoon", tier: 1 },
    });
  });

  it("gives a family one hue and up to three shade tiers (deep, base, light)", () => {
    const pins = pinColors(["solo", "fam-a", "fam-b", "fam-c"], EMPTY_PINS);
    expect(pins.families).toEqual({ fam: "lagoon" });
    expect(pins.projects["fam-a"]).toEqual({ hue: "lagoon", tier: 0 });
    expect(pins.projects["fam-b"]).toEqual({ hue: "lagoon", tier: 1 });
    expect(pins.projects["fam-c"]).toEqual({ hue: "lagoon", tier: 2 });
  });

  it("reuses tiers past three members (the name carries identity)", () => {
    const pins = pinColors(["f-a", "f-b", "f-c", "f-d"], EMPTY_PINS);
    expect(pins.projects["f-d"]).toEqual({ hue: "orchid", tier: 0 });
  });

  it("never repaints a pinned project when the list changes", () => {
    const first = pinColors(["one", "two", "three"], EMPTY_PINS);
    const after = pinColors(["three", "two"], first); // "one" removed, order changed
    expect(after.projects.three).toEqual(first.projects.three);
    expect(after.projects.two).toEqual(first.projects.two);
  });

  it("keeps the pin of a removed project (it may come back)", () => {
    const first = pinColors(["one", "two"], EMPTY_PINS);
    const after = pinColors(["two", "new"], first);
    expect(after.projects.one).toEqual({ hue: "orchid", tier: 1 });
    expect(after.projects.new).toEqual({ hue: "coral", tier: 1 });
  });

  it("a new sibling joins the hue of an already pinned project", () => {
    const first = pinColors(["x", "fam-a"], EMPTY_PINS); // fam-a is solo here
    expect(first.projects["fam-a"]).toEqual({ hue: "lagoon", tier: 1 });
    const after = pinColors(["x", "fam-a", "fam-b"], first);
    expect(after.families.fam).toBe("lagoon");
    expect(after.projects["fam-a"]).toEqual({ hue: "lagoon", tier: 1 }); // unchanged
    expect(after.projects["fam-b"]).toEqual({ hue: "lagoon", tier: 0 }); // lowest free tier
  });

  it("leaves projects unpinned when all seven hues are taken", () => {
    const keys = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const pins = pinColors(keys, EMPTY_PINS);
    expect(Object.keys(pins.projects)).toHaveLength(7);
    expect(pins.projects.h).toBeUndefined();
  });

  it("does not mutate its input", () => {
    const start: Pins = { families: {}, projects: {} };
    pinColors(["a"], start);
    expect(start).toEqual({ families: {}, projects: {} });
  });
});

describe("isResting", () => {
  it("is resting when every task is done, or there are none", () => {
    expect(isResting([task("done"), task("done")])).toBe(true);
    expect(isResting([])).toBe(true);
  });

  it("is active when any task is not done", () => {
    expect(isResting([task("done"), task("todo")])).toBe(false);
    expect(isResting([task("blocked")])).toBe(false);
  });
});

describe("parseSidebarPrefs", () => {
  it("returns empty prefs for garbage", () => {
    for (const raw of [null, "", "not json", "42", "[]", { order: "x" }]) {
      expect(parseSidebarPrefs(raw)).toEqual({ order: [], collapsed: [], pins: EMPTY_PINS });
    }
  });

  it("keeps valid fields and drops invalid entries", () => {
    const raw = JSON.stringify({
      order: ["a", 3, "b"],
      collapsed: ["a", null],
      pins: {
        families: { fam: "lagoon", bad: "neon" },
        projects: {
          a: { hue: "orchid", tier: 1 },
          b: { hue: "nope", tier: 1 },
          c: { hue: "coral", tier: 7 },
        },
      },
    });
    expect(parseSidebarPrefs(raw)).toEqual({
      order: ["a", "b"],
      collapsed: ["a"],
      pins: { families: { fam: "lagoon" }, projects: { a: { hue: "orchid", tier: 1 } } },
    });
  });
});
