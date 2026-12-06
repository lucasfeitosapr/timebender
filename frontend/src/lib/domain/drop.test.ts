import { describe, expect, it } from "vitest";
import { CARRY_PX, colAt, dropDates, labelCarry, labelWidth } from "./drop";

describe("colAt", () => {
  it("turns a pointer x into the day column under it", () => {
    // 31 columns over 620 px: 20 px each
    expect(colAt(0, 620, 31)).toBe(0);
    expect(colAt(19.9, 620, 31)).toBe(0);
    expect(colAt(20, 620, 31)).toBe(1);
    expect(colAt(619, 620, 31)).toBe(30);
  });

  it("clamps to the month at its edges", () => {
    expect(colAt(-5, 620, 31)).toBe(0);
    expect(colAt(700, 620, 31)).toBe(30);
  });

  it("has no column without a width or days", () => {
    expect(colAt(10, 0, 31)).toBeNull();
    expect(colAt(10, 620, 0)).toBeNull();
  });
});

describe("dropDates", () => {
  it("one day: start and end on the day", () => {
    expect(dropDates("2026-12-08", "day")).toEqual({ start: "2026-12-08", end: "2026-12-08" });
  });

  it("start only: no end, the bar fades out", () => {
    expect(dropDates("2026-12-08", "start")).toEqual({ start: "2026-12-08", end: null });
  });
});

describe("labelWidth", () => {
  it("grows with the title, within bounds", () => {
    expect(labelWidth("")).toBe(20);
    expect(labelWidth("Compost bin")).toBeGreaterThan(labelWidth("Bin"));
    expect(labelWidth("x".repeat(200))).toBe(260);
  });
});

describe("labelCarry (Lucas, 6 dec: fade instead of '...')", () => {
  // 31 days over 620 px: 20 px a day
  const at = (from: number, to: number, label = 100) => labelCarry(from, to, 31, 620, label);

  it("nothing to carry when the bar holds the name", () => {
    expect(at(2, 7)).toBeNull(); // 120 px bar
  });

  it("a narrow bar: the name starts inside and carries on past it, up to its own length", () => {
    expect(at(7, 7, 80)).toEqual({ box: 80 }); // 20 px bar, room to spare
  });

  it("carries at most CARRY_PX past the bar's end, then fades", () => {
    expect(at(7, 7, 400)).toEqual({ box: 20 - 6 + CARRY_PX });
  });

  it("stops at the month's edge", () => {
    expect(at(29, 30, 200)).toEqual({ box: 40 - 4 });
  });

  it("nothing until the calendar's width is known", () => {
    expect(labelCarry(7, 7, 31, 0, 60)).toBeNull();
  });
});
