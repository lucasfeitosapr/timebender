// Backups and export (step 08): the list of time log copies, and "Back up now".
// The CSV is a plain download link (exportCsvUrl), so it needs no state.
import { ApiError, backUpNow, getBackups } from "../api/client";
import type { Backup } from "../api/types";

interface BackupState {
  list: Backup[];
  keepDays: number;
  busy: boolean;
  error: string | null;
  /** Set after "Back up now" worked, until the next action. */
  done: boolean;
}

export const backups: BackupState = $state({
  list: [],
  keepDays: 14,
  busy: false,
  error: null,
  done: false,
});

const message = (err: unknown): string =>
  err instanceof ApiError ? (err.detail ?? `the server answered ${err.status}`) : String(err);

export async function loadBackups(): Promise<void> {
  try {
    const data = await getBackups();
    backups.list = data.backups;
    backups.keepDays = data.keep_days;
    backups.error = null;
  } catch (err) {
    backups.error = message(err);
  }
}

export async function backUp(): Promise<void> {
  backups.busy = true;
  backups.error = null;
  backups.done = false;
  try {
    await backUpNow();
    backups.done = true;
    await loadBackups();
  } catch (err) {
    backups.error = message(err);
  } finally {
    backups.busy = false;
  }
}
