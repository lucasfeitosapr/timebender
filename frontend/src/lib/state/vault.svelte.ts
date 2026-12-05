// Shared vault data. Components read from here; only this module calls the API.
import { getVault } from "../api/client";
import type { VaultPayload } from "../api/types";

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
