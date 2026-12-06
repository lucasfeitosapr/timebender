// The only module that talks HTTP (docs/ARCHITECTURE.md, rule 2).
import type {
  AttachBody,
  Backup,
  Backups,
  DatesResult,
  Entry,
  Health,
  IsoDate,
  IsoDateTime,
  RetimeBody,
  StartBody,
  TimeDay,
  TimeRange,
  VaultPayload,
} from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    /** The server's reason, when it gave one (FastAPI `detail` text, or its `message`). */
    readonly detail?: string,
    /** A machine word for the refusal (write-back: "changed", "busy", ...), when given. */
    readonly reason?: string,
  ) {
    super(
      detail ? `API ${path} failed with ${status}: ${detail}` : `API ${path} failed with ${status}`,
    );
    this.name = "ApiError";
  }
}

type Fetch = typeof fetch;

async function fail(res: Response, path: string): Promise<never> {
  let detail: string | undefined;
  let reason: string | undefined;
  try {
    const body: unknown = await res.json();
    const d = (body as { detail?: unknown }).detail;
    if (typeof d === "string") detail = d;
    else if (d && typeof d === "object") {
      const { reason: r, message: m } = d as { reason?: unknown; message?: unknown };
      if (typeof r === "string") reason = r;
      if (typeof m === "string") detail = m;
    }
  } catch {
    // no JSON body: status alone
  }
  throw new ApiError(res.status, path, detail, reason);
}

async function getJson<T>(path: string, fetchFn: Fetch): Promise<T> {
  const res = await fetchFn(path, { headers: { Accept: "application/json" } });
  if (!res.ok) return fail(res, path);
  return (await res.json()) as T;
}

async function postJson<T>(path: string, body: object, fetchFn: Fetch): Promise<T> {
  const res = await fetchFn(path, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return fail(res, path);
  return (await res.json()) as T;
}

export function getHealth(fetchFn: Fetch = fetch): Promise<Health> {
  return getJson<Health>("/api/health", fetchFn);
}

export function getVault(fetchFn: Fetch = fetch): Promise<VaultPayload> {
  return getJson<VaultPayload>("/api/vault", fetchFn);
}

// --- Dates write-back (milestone 3) ---

/**
 * Set a card's dates (null: remove the field). `rev` is the task's `rev` as last read: the
 * server refuses with 412 (reason "changed") when the note changed since.
 */
export async function putDates(
  taskId: string,
  rev: string,
  start: IsoDate | null,
  end: IsoDate | null,
  fetchFn: Fetch = fetch,
): Promise<DatesResult> {
  const path = "/api/vault/dates";
  const res = await fetchFn(path, {
    method: "PUT",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "If-Match": `"${rev}"`,
    },
    body: JSON.stringify({ task_id: taskId, start, end }),
  });
  if (!res.ok) return fail(res, path);
  return (await res.json()) as DatesResult;
}

/** Put the note back as it was before that write; refused once the note changed again. */
export function undoWrite(writeId: string, fetchFn: Fetch = fetch): Promise<DatesResult> {
  return postJson<DatesResult>(
    `/api/vault/writes/${encodeURIComponent(writeId)}/undo`,
    {},
    fetchFn,
  );
}

// --- Time (milestone 2) ---

/** `tzOffset`: minutes east of UTC, i.e. `-new Date().getTimezoneOffset()`. */
export function getTimeDay(
  date: IsoDate,
  tzOffset: number,
  fetchFn: Fetch = fetch,
): Promise<TimeDay> {
  const q = new URLSearchParams({ date, tz_offset: String(tzOffset) });
  return getJson<TimeDay>(`/api/time/day?${q.toString()}`, fetchFn);
}

/** Local days `start` to `end`, both included (the History tab). */
export function getTimeRange(
  start: IsoDate,
  end: IsoDate,
  tzOffset: number,
  fetchFn: Fetch = fetch,
): Promise<TimeRange> {
  const q = new URLSearchParams({ start, end, tz_offset: String(tzOffset) });
  return getJson<TimeRange>(`/api/time/range?${q.toString()}`, fetchFn);
}

// --- Backups and export (step 08) ---

export function getBackups(fetchFn: Fetch = fetch): Promise<Backups> {
  return getJson<Backups>("/api/time/backups", fetchFn);
}

export function backUpNow(fetchFn: Fetch = fetch): Promise<Backup> {
  return postJson<Backup>("/api/time/backups", {}, fetchFn);
}

/** Where the CSV of a range (or of everything, with no range) downloads from. */
export function exportCsvUrl(
  range: { start: IsoDate; end: IsoDate } | null,
  tzOffset: number,
): string {
  const q = new URLSearchParams(range ? { start: range.start, end: range.end } : {});
  q.set("tz_offset", String(tzOffset));
  return `/api/time/export.csv?${q.toString()}`;
}

/** The vault's current fingerprint; cheap, asked every few seconds (step 07). */
export async function getVaultStamp(fetchFn: Fetch = fetch): Promise<string> {
  return (await getJson<{ stamp: string }>("/api/vault/stamp", fetchFn)).stamp;
}

export function startEntry(body: StartBody, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>("/api/time/entries", body, fetchFn);
}

const entryPath = (id: string, action: string): string =>
  `/api/time/entries/${encodeURIComponent(id)}/${action}`;

/** `at` undefined: now. Earlier: "stopped at…". */
export function stopEntry(id: string, at?: IsoDateTime, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "stop"), at ? { at } : {}, fetchFn);
}

export function attachEntry(id: string, body: AttachBody, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "attach"), body, fetchFn);
}

export function noteEntry(id: string, note: string | null, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "note"), { note }, fetchFn);
}

export function retimeEntry(id: string, body: RetimeBody, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "retime"), body, fetchFn);
}

/** A new running entry like this one (same kind, task, project, note). */
export function continueEntry(id: string, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "continue"), {}, fetchFn);
}

export function deleteEntry(id: string, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "delete"), {}, fetchFn);
}

export function restoreEntry(id: string, fetchFn: Fetch = fetch): Promise<Entry> {
  return postJson<Entry>(entryPath(id, "restore"), {}, fetchFn);
}
