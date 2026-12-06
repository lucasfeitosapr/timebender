// Mirrors the backend's Pydantic models (backend/timebender/api/schemas.py and app.py).
// Keep in sync by hand for now; generating these from OpenAPI is a later option.

/** Calendar day as sent by the API: "YYYY-MM-DD". Parsed in lib/domain, not here. */
export type IsoDate = string;
/** Instant with timezone, ISO 8601. */
export type IsoDateTime = string;

export type Status = "todo" | "in-progress" | "blocked" | "done" | "other";

export interface Health {
  status: "ok";
  version: string;
  vault_name: string;
}

export interface Task {
  /** Path relative to the vault root, "/" separators. Stable key. */
  id: string;
  title: string;
  project: string | null;
  status: Status;
  /** The value as written in the note (status:, state: or tag). */
  status_raw: string | null;
  start: IsoDate | null;
  /** Inclusive. */
  end: IsoDate | null;
  estimate_minutes: number | null;
  updated: IsoDate | null;
  /** SHA-256 of the note's bytes (milestone 3): send it back to change the dates. */
  rev: string;
}

export interface Project {
  key: string;
  title: string;
  task_count: number;
}

export interface Issue {
  path: string;
  field: string;
  message: string;
}

export interface VaultPayload {
  vault_name: string;
  scanned_at: IsoDateTime;
  /** Fingerprint of the vault's notes (step 07): the page reloads when it changes. */
  stamp: string;
  tasks: Task[];
  projects: Project[];
  issues: Issue[];
}

// --- Dates write-back (milestone 3): mirrors DatesOut and RefusalOut in schemas.py ------

/** The note's dates after a write or an undo. */
export interface DatesResult {
  task_id: string;
  start: IsoDate | null;
  end: IsoDate | null;
  /** The note's revision now. */
  rev: string;
  /** For "Undo"; null when nothing needed writing. */
  write_id: string | null;
  changed: boolean;
}

// --- Time (milestone 2): mirrors EntryOut, DayOut and the *In bodies in schemas.py --------

export type EntryKind = "task" | "session";

export interface Entry {
  id: string;
  kind: EntryKind;
  start: IsoDateTime;
  /** null while running. */
  stop: IsoDateTime | null;
  task_id: string | null;
  /** The task's title when it was attached: survives a rename. */
  task_title: string | null;
  project: string | null;
  note: string | null;
  running: boolean;
  /** Time in the entry; a running one counts until the server's "now". */
  seconds: number;
}

export interface Spent {
  /** Seconds in task entries, attached or not. */
  tasks: number;
  session: number;
  by_task: Record<string, number>;
  by_project: Record<string, number>;
}

export interface TimeDay {
  date: IsoDate;
  now: IsoDateTime;
  /** Entries touching this local day, oldest first; deleted ones left out. */
  entries: Entry[];
  /** Every running entry, whatever day it started. */
  running: Entry[];
  spent: Spent;
}

/** A copy of the time log (step 08); `created` is the machine's wall clock, no zone. */
export interface Backup {
  name: string;
  size: number;
  created: string;
}

export interface Backups {
  /** Newest first. */
  backups: Backup[];
  keep_days: number;
}

/** Several local days (step 06b, History): `start` to `end`, both included. */
export interface TimeRange {
  start: IsoDate;
  end: IsoDate;
  now: IsoDateTime;
  /** Entries touching the range, oldest first; deleted ones left out. */
  entries: Entry[];
  /** Clipped to the range. */
  spent: Spent;
  /** Seconds on tasks per local day; only days with time. */
  by_day: Record<IsoDate, number>;
}

export interface StartBody {
  kind?: EntryKind;
  /** Default: now. */
  start?: IsoDateTime;
  /** Given: a past entry added by hand. */
  stop?: IsoDateTime;
  task_id?: string | null;
  project?: string | null;
  note?: string | null;
}

export interface AttachBody {
  /** The project then comes from the task. Both empty: detach. */
  task_id?: string | null;
  project?: string | null;
}

export interface RetimeBody {
  start?: IsoDateTime;
  stop?: IsoDateTime;
}
