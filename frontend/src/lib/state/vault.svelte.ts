// Shared vault data. Components read from here; only this module calls the API.
// Step 07: the vault reloads by itself when its notes change (domain/refresh.ts).
import { getVault, getVaultStamp } from "../api/client";
import type { VaultPayload } from "../api/types";
import { watchVault } from "../domain/refresh";

interface VaultState {
  data: VaultPayload | null;
  error: string | null;
  loading: boolean;
}

export const vault: VaultState = $state({ data: null, error: null, loading: false });

export async function loadVault(): Promise<void> {
  vault.loading = true;
  vault.error = null;
  try {
    // $state.raw-like behavior isn't needed at this size; revisit if the vault grows large.
    vault.data = await getVault();
  } catch (err) {
    vault.error = err instanceof Error ? err.message : String(err);
  } finally {
    vault.loading = false;
  }
}

/** How often the page asks whether the vault changed, while it is visible. */
export const VAULT_CHECK_MS = 5000;

/** Starts the auto-refresh; returns the function that stops it. */
export function startVaultRefresh(): () => void {
  const watcher = watchVault({
    getStamp: () => getVaultStamp(),
    known: () => vault.data?.stamp ?? null,
    busy: () => vault.loading,
    visible: () => document.visibilityState === "visible",
    reload: loadVault,
    intervalMs: VAULT_CHECK_MS,
  });
  const now = (): void => void watcher.check();
  document.addEventListener("visibilitychange", now);
  window.addEventListener("focus", now);
  return () => {
    watcher.stop();
    document.removeEventListener("visibilitychange", now);
    window.removeEventListener("focus", now);
  };
}
