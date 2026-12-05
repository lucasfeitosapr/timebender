import { describe, expect, it } from "vitest";
import type { Status } from "../api/types";
import { layoutTask } from "./bars";
import { toDay } from "./dates";

const d = (iso: string): number => toDay(iso) as number;
// December 2026 as the visible window; "today" is 5 Dec.
const DEC = { first: d("2026-12-01"), last: d("2026-12-31") };
const TODAY = d("2026-12-05");
const task = (start: string | null, end: string | null, status: Status = "todo") => ({
  start,
  end,
  status,
});

describe("layoutTask", () => {
  it("has nothing to draw without dates", () => {
    expect(layoutTask(task(null, null), DEC, TODAY)).toBeNull();
  });

  it("draws a full span in window columns (0 = first day), end inclusive", () => {
    expect(layoutTask(task("2026-12-03", "2026-12-10"), DEC, TODAY)).toEqual({
      bar: { from: 2, to: 9, shape: "full", clipStart: false, clipEnd: false },
      tail: null,
    });
  });

  it("draws a one-day task as one column", () => {
    expect(layoutTask(task("2026-12-21", "2026-12-21"), DEC, TODAY)?.bar).toMatchObject({
      from: 20,
      to: 20,
    });
  });

  it("start only: runs to today (at least four days) and fades out", () => {
    expect(layoutTask(task("2026-11-24", null), DEC, TODAY)?.bar).toEqual({
      from: 0,
      to: 4,
      shape: "open-end",
      clipStart: true,
      clipEnd: false,
    });
    expect(layoutTask(task("2026-12-20", null), DEC, TODAY)?.bar).toMatchObject({
      from: 19,
      to: 22,
      shape: "open-end",
    });
  });

  it("end only: four days leading in, fading in", () => {
    expect(layoutTask(task(null, "2026-12-12"), DEC, TODAY)?.bar).toEqual({
      from: 8,
      to: 11,
      shape: "open-start",
      clipStart: false,
      clipEnd: false,
    });
  });

  it("soft tail: not done and the horizon is behind us, the tail runs to today", () => {
    expect(layoutTask(task("2026-11-27", "2026-12-01", "in-progress"), DEC, TODAY)).toEqual({
      bar: { from: 0, to: 0, shape: "full", clipStart: true, clipEnd: false },
      tail: { from: 1, to: 4 },
    });
  });

  it("no tail for done work, or while the horizon is still ahead", () => {
    expect(layoutTask(task("2026-11-27", "2026-12-01", "done"), DEC, TODAY)?.tail).toBeNull();
    expect(layoutTask(task("2026-12-01", "2026-12-05"), DEC, TODAY)?.tail).toBeNull();
  });

  it("clips spans that cross the window edges", () => {
    expect(layoutTask(task("2026-12-28", "2027-01-08"), DEC, TODAY)?.bar).toEqual({
      from: 27,
      to: 30,
      shape: "full",
      clipStart: false,
      clipEnd: true,
    });
  });

  it("is nothing when the bar and the tail fall outside the window", () => {
    expect(layoutTask(task("2026-11-16", "2026-11-21", "done"), DEC, TODAY)).toBeNull();
    expect(layoutTask(task("2027-02-01", "2027-02-03"), DEC, TODAY)).toBeNull();
  });

  it("keeps a visible tail even when its bar is in an earlier month", () => {
    expect(layoutTask(task("2026-11-20", "2026-11-25", "todo"), DEC, TODAY)).toEqual({
      bar: null,
      tail: { from: 0, to: 4 },
    });
  });

  it("ignores an end before the start (the backend reports it)", () => {
    expect(layoutTask(task("2026-12-08", "2026-12-02"), DEC, TODAY)?.bar).toMatchObject({
      from: 7,
      shape: "open-end",
    });
  });
});
