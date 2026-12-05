import { describe, expect, it } from "vitest";
import { ApiError, getHealth, getVault } from "./client";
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

describe("getVault", () => {
  it("calls /api/vault and returns the payload", async () => {
    const payload: VaultPayload = {
      vault_name: "v",
      scanned_at: "2026-12-05T07:00:00Z",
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
