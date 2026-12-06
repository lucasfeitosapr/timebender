// Vault auto-refresh (milestone 2, step 07): every few seconds, while the page is visible,
// ask the server for the vault's stamp (file names, sizes, times) and reload the vault only
// when it differs from the one shown. Also checked when Lucas comes back to the window.
// Everything outside is passed in, so this is tested with fake timers (refresh.test.ts).

export interface WatchDeps {
  getStamp: () => Promise<string>;
  /** Stamp of the vault on screen; null before the first load. */
  known: () => string | null;
  /** A load is already under way. */
  busy: () => boolean;
  visible: () => boolean;
  reload: () => Promise<void>;
  intervalMs: number;
}

export interface Watcher {
  /** Checks now; true when it reloaded. */
  check: () => Promise<boolean>;
  stop: () => void;
}

export function watchVault(deps: WatchDeps): Watcher {
  let checking = false;

  async function check(): Promise<boolean> {
    const known = deps.known();
    if (checking || known === null || deps.busy() || !deps.visible()) return false;
    checking = true;
    try {
      let stamp: string;
      try {
        stamp = await deps.getStamp();
      } catch {
        return false; // the server is down: the page already says so on the next load
      }
      if (stamp === deps.known()) return false;
      await deps.reload();
      return true;
    } finally {
      checking = false;
    }
  }

  const timer = setInterval(() => void check(), deps.intervalMs);
  return { check, stop: () => clearInterval(timer) };
}
