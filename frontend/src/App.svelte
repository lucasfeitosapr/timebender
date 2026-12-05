<script lang="ts">
  import { getHealth } from "./lib/api/client";

  // Step 01 only proves the wiring: UI → Vite proxy → FastAPI.
  const health = getHealth();
</script>

<main>
  <h1>TimeBender</h1>
  {#await health}
    <p>Connecting…</p>
  {:then h}
    <p>Backend {h.status} · v{h.version} · vault <strong>{h.vault_name}</strong></p>
  {:catch}
    <p>Backend not reachable. Is <code>python -m timebender</code> running?</p>
  {/await}
</main>

<style>
  main {
    max-width: 40rem;
    margin: 4rem auto;
    padding: 0 1rem;
  }
</style>
