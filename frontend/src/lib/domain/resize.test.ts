import { describe, expect, it } from "vitest";
import { toDay } from "./dates";
import { dayDelta, dragDates, keyStep, shownSpan } from "./resize";

const TODAY = toDay("2026-12-06") ?? 0;
const d = (iso: string): number => toDay(iso) ?? NaN;
const t = (start: string | null, end: string | null) => ({ start, end });

describe("shownSpan: the days a bar covers, as drawn (not clipped to the month)", () => {
  it("start and end", () => {
    expect(shownSpan(t("2026-12-03", "2026-12-10"), TODAY)).toEqual({
      from: d("2026-12-03"),
      to: d("2026-12-10"),
    });
  });

  it("start only: to today, at least 4 days", () => {
    expect(shownSpan(t("2026-12-05", null), TODAY)).toEqual({
      from: d("2026-12-05"),
      to: d("2026-12-08"),
    });
    expect(shownSpan(t("2026-11-20", null), TODAY)).toEqual({
      from: d("2026-11-20"),
      to: TODAY,
    });
  });

  it("end only: 4 days leading in", () => {
    expect(shownSpan(t(null, "2026-12-12"), TODAY)).toEqual({
      from: d("2026-12-09"),
      to: d("2026-12-12"),
    });
  });

  it("no dates, or end before start: as the calendar draws it", () => {
    expect(shownSpan(t(null, null), TODAY)).toBeNull();
    expect(shownSpan(t("2026-12-10", "2026-12-03"), TODAY)).toEqual({
      from: d("2026-12-10"),
      to: d("2026-12-13"),
    });
  });
});

describe("dragDates", () => {
  const full = t("2026-12-03", "2026-12-10");

  it("move: both dates shift, the length is kept", () => {
    expect(dragDates(full, TODAY, "move", 2)).toEqual(t("2026-12-05", "2026-12-12"));
    expect(dragDates(full, TODAY, "move", -3)).toEqual(t("2026-11-30", "2026-12-07"));
  });

  it("move keeps a missing date missing", () => {
    expect(dragDates(t("2026-12-05", null), TODAY, "move", 1)).toEqual(t("2026-12-06", null));
    expect(dragDates(t(null, "2026-12-12"), TODAY, "move", -2)).toEqual(t(null, "2026-12-10"));
  });

  it("start or end: only that date changes", () => {
    expect(dragDates(full, TODAY, "start", -2)).toEqual(t("2026-12-01", "2026-12-10"));
    expect(dragDates(full, TODAY, "end", 3)).toEqual(t("2026-12-03", "2026-12-13"));
  });

  it("never past the other end: one day is the shortest", () => {
    expect(dragDates(full, TODAY, "start", 20)).toEqual(t("2026-12-10", "2026-12-10"));
    expect(dragDates(full, TODAY, "end", -20)).toEqual(t("2026-12-03", "2026-12-03"));
  });

  it("dragging the faded end of a start-only bar gives it an end", () => {
    // drawn 5 → 8 Dec; pulled one day further
    expect(dragDates(t("2026-12-05", null), TODAY, "end", 1)).toEqual(
      t("2026-12-05", "2026-12-09"),
    );
  });

  it("dragging the faded start of an end-only bar gives it a start", () => {
    // drawn 9 → 12 Dec; pulled one day earlier
    expect(dragDates(t(null, "2026-12-12"), TODAY, "start", -1)).toEqual(
      t("2026-12-08", "2026-12-12"),
    );
  });

  it("no change for no movement, or for a task without dates", () => {
    expect(dragDates(full, TODAY, "move", 0)).toBeNull();
    expect(dragDates(t(null, null), TODAY, "move", 2)).toBeNull();
  });

  it("no change when a clamp lands where it was", () => {
    expect(dragDates(t("2026-12-10", "2026-12-10"), TODAY, "start", 3)).toBeNull();
  });
});

describe("dayDelta", () => {
  it("whole days from a pointer distance, rounding to the nearest", () => {
    expect(dayDelta(0, 30)).toBe(0);
    expect(dayDelta(14, 30)).toBe(0);
    expect(dayDelta(16, 30)).toBe(1);
    expect(dayDelta(-46, 30)).toBe(-2);
  });

  it("zero while the column width isn't known", () => {
    expect(dayDelta(100, 0)).toBe(0);
  });

  it("never -0", () => {
    expect(Object.is(dayDelta(-3, 30), 0)).toBe(true);
  });
});

describe("keyStep: the keyboard way on a focused bar", () => {
  it("arrows move the bar; Shift moves its end; Ctrl moves its start", () => {
    expect(keyStep("ArrowRight", false, false)).toEqual({ mode: "move", delta: 1 });
    expect(keyStep("ArrowLeft", false, false)).toEqual({ mode: "move", delta: -1 });
    expect(keyStep("ArrowRight", true, false)).toEqual({ mode: "end", delta: 1 });
    expect(keyStep("ArrowLeft", false, true)).toEqual({ mode: "start", delta: -1 });
  });

  it("other keys are not ours", () => {
    expect(keyStep("ArrowUp", false, false)).toBeNull();
    expect(keyStep("a", false, false)).toBeNull();
    expect(keyStep("ArrowRight", true, true)).toBeNull();
  });
});
