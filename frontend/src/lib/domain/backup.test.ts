import { describe, expect, it } from "vitest";
import type { Backup } from "../api/types";
import { backupSummary, formatSize } from "./backup";

const at = (d: number, h: number, m = 0): string =>
  `2026-12-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
const b = (created: string): Backup => ({ name: `timebender-${created}.db`, size: 1, created });
const NOW = new Date(2026, 11, 6, 15, 0);

describe("formatSize", () => {
  it("bytes, KB, MB", () => {
    expect(formatSize(800)).toBe("800 B");
    expect(formatSize(48_200)).toBe("48 KB");
    expect(formatSize(3_400_000)).toBe("3.4 MB");
  });
});

describe("backupSummary", () => {
  it("says when there is none yet", () => {
    expect(backupSummary([], 14, NOW)).toBe(
      "No backup yet: one is made the first day you track time.",
    );
  });

  it("names the newest, then how many are kept", () => {
    expect(backupSummary([b(at(6, 9, 30)), b(at(5, 20))], 14, NOW)).toBe(
      "Last backup today 09:30 · 2 copies kept (last 14 days)",
    );
    expect(backupSummary([b(at(5, 20))], 14, NOW)).toBe(
      "Last backup yesterday 20:00 · 1 copy kept (last 14 days)",
    );
  });
});
