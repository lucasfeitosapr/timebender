// The only module that talks HTTP (docs/ARCHITECTURE.md, rule 2).
import type { Health, VaultPayload } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`API ${path} failed with ${status}`);
    this.name = "ApiError";
  }
}

type Fetch = typeof fetch;

async function getJson<T>(path: string, fetchFn: Fetch): Promise<T> {
  const res = await fetchFn(path, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new ApiError(res.status, path);
  return (await res.json()) as T;
}

export function getHealth(fetchFn: Fetch = fetch): Promise<Health> {
  return getJson<Health>("/api/health", fetchFn);
}

export function getVault(fetchFn: Fetch = fetch): Promise<VaultPayload> {
  return getJson<VaultPayload>("/api/vault", fetchFn);
}
