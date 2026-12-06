import { describe, expect, it } from "vitest";
import { fromDay, rangeDays, toDay } from "./dates";
import {
  drawnRange,
  moveAnchor,
  nearDrawnEdge,
  stepFrom,
  visibleDays,
  nearEnd,
  parseZoom,
  periodWords,
  windowLabel,
  zoomAnchor,
  zoomWindow,
} from "./zoom";

const d = (iso: string): number => toDay(iso) ?? NaN;
const iso = (w: { first: number; last: number }): [string, string] => [
  fromDay(w.first),
  fromDay(w.last),
];

describe("zoomWindow: the days shown", () => {
  it("month: the anchor's calendar month", () => {
    expect(iso(zoomWindow("month", d("2026-12-06")))).toEqual(["2026-12-01", "2026-12-31"]);
    expect(iso(zoomWindow("month", d("2027-02-14")))).toEqual(["2027-02-01", "2027-02-28"]);
  });

  it("week: Monday to Sunday holding the anchor", () => {
    expect(iso(zoomWindow("week", d("2026-12-06")))).toEqual(["2026-11-30", "2026-12-06"]);
    expect(iso(zoomWindow("week", d("2026-12-07")))).toEqual(["2026-12-07", "2026-12-13"]);
  });

  it("2 weeks: the anchor's week and the next", () => {
    expect(iso(zoomWindow("2weeks", d("2026-12-06")))).toEqual(["2026-11-30", "2026-12-13"]);
  });
});

describe("moveAnchor: ‹ and › move by the zoom's own step", () => {
  it("month: to the first of the next or previous month", () => {
    expect(fromDay(moveAnchor("month", d("2026-12-20"), 1))).toBe("2027-01-01");
    expect(fromDay(moveAnchor("month", d("2026-12-20"), -1))).toBe("2026-11-01");
  });

  it("week: 7 days; 2 weeks: 14 days", () => {
    expect(fromDay(moveAnchor("week", d("2026-12-06"), 1))).toBe("2026-12-13");
    expect(fromDay(moveAnchor("2weeks", d("2026-12-06"), -1))).toBe("2026-11-22");
  });
});

describe("zoomAnchor: where a new zoom lands", () => {
  const dec = zoomWindow("month", d("2026-12-20"));
  it("on today when today is in view", () => {
    expect(fromDay(zoomAnchor(d("2026-12-20"), d("2026-12-06"), dec))).toBe("2026-12-06");
  });
  it("else on the first day in view", () => {
    const jan = zoomWindow("month", d("2027-01-01"));
    expect(fromDay(zoomAnchor(d("2027-01-01"), d("2026-12-06"), jan))).toBe("2027-01-01");
  });
});

describe("windowLabel", () => {
  it("a month by name; weeks as a range", () => {
    expect(windowLabel("month", zoomWindow("month", d("2026-12-06")))).toBe("December 2026");
    expect(windowLabel("week", zoomWindow("week", d("2026-12-06")))).toBe("30 Nov – 6 Dec 2026");
    expect(windowLabel("2weeks", zoomWindow("2weeks", d("2026-12-28")))).toBe(
      "28 Dec 2026 – 10 Jan 2027",
    );
  });
});

describe("scrolling sideways in Week and 2 weeks", () => {
  it("a month does not scroll; weeks show 7 or 14 days a screen", () => {
    expect(visibleDays("month")).toBeNull();
    expect(visibleDays("week")).toBe(7);
    expect(visibleDays("2weeks")).toBe(14);
  });

  it("drawnRange: two screens before, three after", () => {
    expect(iso(drawnRange(d("2026-11-30"), 7))).toEqual(["2026-11-16", "2026-12-27"]);
  });

  it("nearDrawnEdge: within half a screen of either end", () => {
    const drawn = drawnRange(d("2026-11-30"), 7); // 16 Nov – 27 Dec
    expect(nearDrawnEdge(d("2026-11-30"), 7, drawn)).toBe(false);
    expect(nearDrawnEdge(d("2026-11-19"), 7, drawn)).toBe(true);
    expect(nearDrawnEdge(d("2026-12-17"), 7, drawn)).toBe(false);
    expect(nearDrawnEdge(d("2026-12-19"), 7, drawn)).toBe(true);
  });

  it("stepFrom: › to the next Monday's week, ‹ back to this Monday mid-week", () => {
    expect(fromDay(stepFrom(d("2026-12-03"), "week", 1))).toBe("2026-12-07");
    expect(fromDay(stepFrom(d("2026-12-03"), "week", -1))).toBe("2026-11-30");
    expect(fromDay(stepFrom(d("2026-11-30"), "week", -1))).toBe("2026-11-23");
    expect(fromDay(stepFrom(d("2026-12-03"), "2weeks", 1))).toBe("2026-12-14");
    expect(fromDay(stepFrom(d("2026-12-03"), "2weeks", -1))).toBe("2026-11-23");
  });
});

describe("Day zoom (step 06d): one day a screen, for the hour ruler", () => {
  it("shows the anchor day; ‹ › move a day; scrolls sideways", () => {
    expect(iso(zoomWindow("day", d("2026-12-06")))).toEqual(["2026-12-06", "2026-12-06"]);
    expect(fromDay(moveAnchor("day", d("2026-12-06"), -1))).toBe("2026-12-05");
    expect(fromDay(stepFrom(d("2026-12-06"), "day", 1))).toBe("2026-12-07");
    expect(visibleDays("day")).toBe(1);
  });

  it("label and words", () => {
    expect(windowLabel("day", zoomWindow("day", d("2026-12-06")))).toBe("Sun 6 Dec 2026");
    expect(periodWords("day")).toBe("this day");
    expect(parseZoom("day")).toBe("day");
  });
});

describe("small helpers", () => {
  it("periodWords for the bar's label", () => {
    expect(periodWords("month")).toBe("this month");
    expect(periodWords("week")).toBe("this week");
    expect(periodWords("2weeks")).toBe("these two weeks");
  });

  it("nearEnd: the last quarter of the window (at least 2 days) flips hints to the left", () => {
    expect(nearEnd(23, 31)).toBe(false);
    expect(nearEnd(24, 31)).toBe(true);
    expect(nearEnd(4, 7)).toBe(false);
    expect(nearEnd(5, 7)).toBe(true);
  });

  it("parseZoom: anything else is a month", () => {
    expect(parseZoom("week")).toBe("week");
    expect(parseZoom("2weeks")).toBe("2weeks");
    expect(parseZoom("year")).toBe("month");
    expect(parseZoom(undefined)).toBe("month");
  });

  it("rangeDays across a month end keeps each day's own date", () => {
    expect(rangeDays(d("2026-11-29"), d("2026-12-01")).map((x) => x.date)).toEqual([29, 30, 1]);
  });
});
