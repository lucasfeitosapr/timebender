import { describe, expect, it } from "vitest";
import {
  ApiError,
  attachEntry,
  continueEntry,
  deleteEntry,
  getHealth,
  getTimeDay,
  backUpNow,
  exportCsvUrl,
  getBackups,
  getTimeRange,
  getVault,
  getVaultStamp,
  noteEntry,
  putDates,
  restoreEntry,
  undoWrite,
  retimeEntry,
  startEntry,
  stopEntry,
} from "./client";
import type { VaultPayload } from "./types";

const fakeFetch = (status: number, body: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe("getHealth", () => {
  it("returns the parsed health payload", async () => {
    const health = await getHealth(
      fakeFetch(200, { status: "ok", version: "0.1.0", vault_name: "v" }),
    );
    expect(health.vault_name).toBe("v");
  });

  it("throws ApiError on a non-2xx response", async () => {
    await expect(getHealth(fakeFetch(500, {}))).rejects.toBeInstanceOf(ApiError);
  });
});

describe("getVaultStamp", () => {
  it("calls /api/vault/stamp and returns the stamp", async () => {
    let calledWith = "";
    const fetchFn = (async (input: RequestInfo | URL) => {
      calledWith = String(input);
      return new Response(JSON.stringify({ stamp: "abc" }), { status: 200 });
    }) as typeof fetch;
    expect(await getVaultStamp(fetchFn)).toBe("abc");
    expect(calledWith).toBe("/api/vault/stamp");
  });
});

describe("getVault", () => {
  it("calls /api/vault and returns the payload", async () => {
    const payload: VaultPayload = {
      vault_name: "v",
      scanned_at: "2026-12-05T07:00:00Z",
      stamp: "abc",
      tasks: [],
      projects: [{ key: "garden", title: "Garden", task_count: 0 }],
      issues: [],
    };
    let calledWith = "";
    const fetchFn = (async (input: RequestInfo | URL) => {
      calledWith = String(input);
      return new Response(JSON.stringify(payload), { status: 200 });
    }) as typeof fetch;
    const result = await getVault(fetchFn);
    expect(calledWith).toBe("/api/vault");
    expect(result.projects[0]?.title).toBe("Garden");
  });
});

describe("time API", () => {
  type Call = { url: string; method: string; body: unknown };
  const recorder = (status = 200, reply: unknown = {}) => {
    const calls: Call[] = [];
    const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return new Response(JSON.stringify(reply), { status });
    }) as typeof fetch;
    return { calls, fetchFn };
  };

  it("asks for one local day with the browser's offset", async () => {
    const { calls, fetchFn } = recorder();
    await getTimeDay("2026-12-05", -180, fetchFn);
    expect(calls[0]?.url).toBe("/api/time/day?date=2026-12-05&tz_offset=-180");
  });

  it("asks for a range of local days, both ends included", async () => {
    const { calls, fetchFn } = recorder();
    await getTimeRange("2026-11-30", "2026-12-06", -180, fetchFn);
    expect(calls[0]?.url).toBe("/api/time/range?start=2026-11-30&end=2026-12-06&tz_offset=-180");
  });

  it("lists backups and makes one", async () => {
    const { calls, fetchFn } = recorder();
    await getBackups(fetchFn);
    await backUpNow(fetchFn);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET /api/time/backups",
      "POST /api/time/backups",
    ]);
  });

  it("builds the CSV link for a range or for everything", () => {
    expect(exportCsvUrl({ start: "2026-11-30", end: "2026-12-06" }, -180)).toBe(
      "/api/time/export.csv?start=2026-11-30&end=2026-12-06&tz_offset=-180",
    );
    expect(exportCsvUrl(null, 60)).toBe("/api/time/export.csv?tz_offset=60");
  });

  it("starts an entry with a JSON POST", async () => {
    const { calls, fetchFn } = recorder();
    await startEntry({ task_id: "cards/x.md", note: "hi" }, fetchFn);
    expect(calls[0]).toEqual({
      url: "/api/time/entries",
      method: "POST",
      body: { task_id: "cards/x.md", note: "hi" },
    });
  });

  it("sends each change to its own path, ids encoded", async () => {
    const { calls, fetchFn } = recorder();
    await stopEntry("a b", "2026-12-05T10:00:00Z", fetchFn);
    await stopEntry("a", undefined, fetchFn);
    await attachEntry("a", { project: "p" }, fetchFn);
    await noteEntry("a", null, fetchFn);
    await retimeEntry("a", { start: "2026-12-05T09:00:00Z" }, fetchFn);
    await continueEntry("a", fetchFn);
    await deleteEntry("a", fetchFn);
    await restoreEntry("a", fetchFn);
    expect(calls.map((c) => [c.url, c.body])).toEqual([
      ["/api/time/entries/a%20b/stop", { at: "2026-12-05T10:00:00Z" }],
      ["/api/time/entries/a/stop", {}],
      ["/api/time/entries/a/attach", { project: "p" }],
      ["/api/time/entries/a/note", { note: null }],
      ["/api/time/entries/a/retime", { start: "2026-12-05T09:00:00Z" }],
      ["/api/time/entries/a/continue", {}],
      ["/api/time/entries/a/delete", {}],
      ["/api/time/entries/a/restore", {}],
    ]);
    expect(calls.every((c) => c.method === "POST")).toBe(true);
  });

  it("keeps the server's reason when a rule says no", async () => {
    const { fetchFn } = recorder(409, { detail: "a session timer is already running" });
    const err = await startEntry({ kind: "session" }, fetchFn).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(409);
    expect((err as ApiError).detail).toBe("a session timer is already running");
  });
});

describe("dates write-back (milestone 3)", () => {
  const result = {
    task_id: "cards/a b.md",
    start: "2026-12-07",
    end: null,
    rev: "new",
    write_id: "w1",
    changed: true,
  };

  it("PUTs the dates with the rev in If-Match, quoted", async () => {
    let seen: { url: string; init: RequestInit | undefined } = { url: "", init: undefined };
    const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = { url: String(input), init };
      return new Response(JSON.stringify(result), { status: 200 });
    }) as typeof fetch;
    expect(await putDates("cards/a b.md", "old", "2026-12-07", null, fetchFn)).toEqual(result);
    expect(seen.url).toBe("/api/vault/dates");
    expect(seen.init?.method).toBe("PUT");
    expect((seen.init?.headers as Record<string, string>)["If-Match"]).toBe('"old"');
    expect(JSON.parse(String(seen.init?.body))).toEqual({
      task_id: "cards/a b.md",
      start: "2026-12-07",
      end: null,
    });
  });

  it("POSTs an undo to the write's path", async () => {
    let url = "";
    const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
      url = `${init?.method} ${String(input)}`;
      return new Response(JSON.stringify(result), { status: 200 });
    }) as typeof fetch;
    await undoWrite("w/1", fetchFn);
    expect(url).toBe("POST /api/vault/writes/w%2F1/undo");
  });

  it("keeps the refusal's reason and message", async () => {
    const fetchFn = fakeFetch(412, {
      detail: { reason: "changed", message: "the note changed since it was read" },
    });
    const err = await putDates("t", "r", null, null, fetchFn).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(412);
    expect((err as ApiError).reason).toBe("changed");
    expect((err as ApiError).detail).toBe("the note changed since it was read");
  });

  it("has no reason for a plain-text refusal", async () => {
    const err = await undoWrite("w", fakeFetch(404, { detail: "no such write" })).catch(
      (e: unknown) => e,
    );
    expect((err as ApiError).reason).toBeUndefined();
    expect((err as ApiError).detail).toBe("no such write");
  });
});
