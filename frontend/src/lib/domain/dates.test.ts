import { describe, expect, it } from "vitest";
import { fromDay, monthDays, shiftMonth, toDay, todayIso } from "./dates";

describe("toDay / fromDay", () => {
  it("round-trips calendar days", () => {
    for (const iso of ["2026-12-05", "2027-01-01", "2024-02-29", "1999-12-31"]) {
      const day = toDay(iso);
      expect(day).not.toBeNull();
      expect(fromDay(day as number)).toBe(iso);
    }
  });

  it("counts whole days, independent of time zones", () => {
    expect((toDay("2026-12-06") as number) - (toDay("2026-12-05") as number)).toBe(1);
    expect((toDay("2027-01-01") as number) - (toDay("2026-12-31") as number)).toBe(1);
    expect((toDay("2026-03-30") as number) - (toDay("2026-03-28") as number)).toBe(2); // DST
  });

  it("rejects malformed or impossible dates", () => {
    for (const bad of ["", "2026-13-01", "2026-02-30", "5 dec", "2026-1-5", null]) {
      expect(toDay(bad)).toBeNull();
    }
  });
});

describe("todayIso", () => {
  it("uses the local calendar date", () => {
    expect(todayIso(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(todayIso(new Date(2026, 0, 1, 0, 1))).toBe("2026-01-01");
  });
});

describe("monthDays", () => {
  it("lists every day of the month with weekday and weekend flag", () => {
    const dec = monthDays({ year: 2026, month: 11 });
    expect(dec).toHaveLength(31);
    expect(dec[0]).toMatchObject({ iso: "2026-12-01", date: 1, weekday: 2, weekend: false });
    expect(dec[4]).toMatchObject({ iso: "2026-12-05", weekday: 6, weekend: true });
    expect(dec[30]?.iso).toBe("2026-12-31");
  });

  it("knows leap years", () => {
    expect(monthDays({ year: 2028, month: 1 })).toHaveLength(29);
    expect(monthDays({ year: 2027, month: 1 })).toHaveLength(28);
  });
});

describe("shiftMonth", () => {
  it("moves across year boundaries", () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth({ year: 2026, month: 5 }, 0)).toEqual({ year: 2026, month: 5 });
  });
});
