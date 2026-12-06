import { describe, expect, it } from "vitest";
import type { Entry } from "../api/types";
import { parsePins, pinKey, pinOf, startBodyOf, stripRows, togglePin } from "./pins";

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

describe("pinOf / pinKey", () => {
  it("pins what an entry is about: its task, else its project, else its note", () => {
    const task = pinOf(entry({ task_id: "cards/x.md", task_title: "X", project: "p" }));
    expect(task).toEqual({ task_id: "cards/x.md", project: "p", note: null, label: "X" });
    expect(pinKey(task!)).toBe("task:cards/x.md");
    expect(pinKey(pinOf(entry({ project: "p" }))!)).toBe("project:p");
    expect(pinKey(pinOf(entry({ note: "emails" }))!)).toBe("note:emails");
  });

  it("can't pin an entry about nothing, or the session timer", () => {
    expect(pinOf(entry())).toBeNull();
    expect(pinOf(entry({ kind: "session", note: "x" }))).toBeNull();
  });
});

describe("togglePin", () => {
  it("adds at the end, and removes when already pinned", () => {
    const a = pinOf(entry({ project: "a" }))!;
    const b = pinOf(entry({ project: "b" }))!;
    const pins = togglePin(togglePin([], a), b);
    expect(pins.map(pinKey)).toEqual(["project:a", "project:b"]);
    expect(togglePin(pins, a).map(pinKey)).toEqual(["project:b"]);
  });
});

describe("startBodyOf", () => {
  it("starts what the pin is about", () => {
    expect(startBodyOf({ task_id: "t", project: "p", note: null, label: "T" })).toEqual({
      task_id: "t",
    });
    expect(startBodyOf({ task_id: null, project: "p", note: null, label: "p" })).toEqual({
      project: "p",
    });
    expect(startBodyOf({ task_id: null, project: null, note: "emails", label: "emails" })).toEqual({
      note: "emails",
    });
  });
});

describe("stripRows", () => {
  it("shows running timers first, then pinned ones that are not running", () => {
    const pins = [
      pinOf(entry({ project: "a" }))!,
      pinOf(entry({ task_id: "t", task_title: "T" }))!,
      pinOf(entry({ project: "c" }))!,
    ];
    const running = [
      entry({ id: "r1", task_id: "t", task_title: "T" }),
      entry({ id: "r2", project: "z" }),
    ];
    const rows = stripRows(pins, running);
    expect(rows.map((r) => [r.entry?.id ?? null, r.pin ? pinKey(r.pin) : null])).toEqual([
      ["r1", "task:t"],
      ["r2", null],
      [null, "project:a"],
      [null, "project:c"],
    ]);
  });
});

describe("parsePins", () => {
  it("keeps valid saved pins and drops the rest", () => {
    const raw = JSON.stringify([
      { task_id: "t", project: "p", note: null, label: "T" },
      { task_id: null, project: null, note: null, label: "nothing" },
      { task_id: 5 },
      "x",
    ]);
    expect(parsePins(raw)).toEqual([{ task_id: "t", project: "p", note: null, label: "T" }]);
    expect(parsePins("not json")).toEqual([]);
    expect(parsePins(null)).toEqual([]);
  });

  it("drops a second pin about the same thing", () => {
    const one = { task_id: null, project: "p", note: null, label: "p" };
    expect(parsePins(JSON.stringify([one, one]))).toEqual([one]);
  });
});
