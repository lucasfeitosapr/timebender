<script lang="ts">
  // Step 05: the project sidebar. The calendar (06) fills the area on its right,
  // and the board (07) gets its own view.
  import { onMount } from "svelte";
  import Sidebar from "./lib/features/sidebar/Sidebar.svelte";
  import { theme, setTheme } from "./lib/state/theme.svelte";
  import { vault, loadVault } from "./lib/state/vault.svelte";
  import { AERO_LEVELS } from "./lib/theme/prefs";
  import Button from "./lib/ui/Button.svelte";
  import ButtonGroup from "./lib/ui/ButtonGroup.svelte";
  import GlassWindow from "./lib/ui/GlassWindow.svelte";
  import Panel from "./lib/ui/Panel.svelte";

  onMount(loadVault);
</script>

<GlassWindow title="TimeBender" subtitle={vault.data?.vault_name ?? "…"}>
  {#snippet toolbar()}
    <ButtonGroup label="Bar style">
      <Button pressed={theme.bars === "gloss"} onclick={() => setTheme({ bars: "gloss" })}>
        Glossy bars
      </Button>
      <Button pressed={theme.bars === "flat"} onclick={() => setTheme({ bars: "flat" })}>
        Flat bars
      </Button>
    </ButtonGroup>
    <ButtonGroup label="Aero intensity">
      {#each AERO_LEVELS as level (level)}
        <Button pressed={theme.aero === level} onclick={() => setTheme({ aero: level })}>
          Aero {level}
        </Button>
      {/each}
    </ButtonGroup>
    <span class="spacer"></span>
    <Button onclick={loadVault} disabled={vault.loading}>Reload vault</Button>
  {/snippet}

  <Panel>
    {#if vault.error}
      <p class="note">
        Backend not reachable ({vault.error}). Is <code>python -m timebender</code> running?
      </p>
    {:else if !vault.data}
      <p class="note">Reading the vault…</p>
    {:else}
      <div class="layout">
        <Sidebar projects={vault.data.projects} tasks={vault.data.tasks} />
        <div class="placeholder">
          <p>The calendar arrives here in step 06.</p>
          <p class="note">
            {vault.data.tasks.length} tasks · {vault.data.projects.length} projects ·
            {vault.data.issues.length} issues
          </p>
        </div>
      </div>
    {/if}
  </Panel>
</GlassWindow>

<style>
  .spacer {
    flex: 1;
  }
  .layout {
    display: flex;
    align-items: stretch;
    min-height: 420px;
  }
  .layout :global(.sidebar) {
    border-right: 1px solid var(--grid-line);
  }
  .placeholder {
    flex: 1;
    display: grid;
    place-content: center;
    text-align: center;
    color: var(--text-muted);
    background-image: repeating-linear-gradient(
      90deg,
      transparent 0 31px,
      var(--grid-line) 31px 32px
    );
  }
  .placeholder p {
    margin: 0;
  }
  .note {
    margin: 0;
    padding: var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
</style>
