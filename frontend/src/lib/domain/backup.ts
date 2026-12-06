// Backups and export (milestone 2, step 08): the short line under History that says when the
// last copy of the time log was made. Pure (backup.test.ts).
import type { Backup } from "../api/types";
import { sinceLabel } from "./timers";

export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** "Last backup today 09:30 · 3 copies kept (last 14 days)"; newest first in `backups`. */
export function backupSummary(backups: readonly Backup[], keepDays: number, now: Date): string {
  const newest = backups[0];
  if (!newest) return "No backup yet: one is made the first day you track time.";
  const when = sinceLabel(newest.created, now);
  const today = /^\d{2}:\d{2}$/.test(when) ? `today ${when}` : when;
  const copies = backups.length === 1 ? "1 copy" : `${backups.length} copies`;
  return `Last backup ${today} · ${copies} kept (last ${keepDays} days)`;
}
