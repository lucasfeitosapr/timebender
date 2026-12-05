import { describe, expect, it } from "vitest";
import { ApiError, getHealth } from "./client";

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
