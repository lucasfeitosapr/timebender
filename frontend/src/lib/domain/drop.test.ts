import { describe, expect, it } from "vitest";
import { colAt, dropDates, labelSide, labelWidth } from "./drop";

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
    expect(labelWidth("")).toBe(24);
    expect(labelWidth("Compost bin")).toBeGreaterThan(labelWidth("Bin"));
    expect(labelWidth("x".repeat(200))).toBe(180);
  });
});

describe("labelSide", () => {
  // 31 days over 620 px: 20 px a day
  const at = (from: number, to: number, label = 60) => labelSide(from, to, 31, 620, label);

  it("inside when the bar holds the name", () => {
    expect(at(2, 6)).toBe("inside"); // 100 px
  });

  it("after a narrow bar when there is room to its right", () => {
    expect(at(7, 7)).toBe("after"); // 20 px
  });

  it("before a narrow bar at the month's right edge", () => {
    expect(at(29, 30)).toBe("before");
  });

  it("inside when neither side has room (a very wide name)", () => {
    expect(labelSide(15, 15, 31, 620, 400)).toBe("inside");
  });

  it("inside until the width is known", () => {
    expect(labelSide(7, 7, 31, 0, 60)).toBe("inside");
  });
});
