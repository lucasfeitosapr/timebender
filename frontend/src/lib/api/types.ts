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
  tasks: Task[];
  projects: Project[];
  issues: Issue[];
}
