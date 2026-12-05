<script lang="ts">
  // Step 06: sidebar + month calendar side by side, in one scroll area so their rows
  // line up. The board (07) gets its own view.
  import { onMount } from "svelte";
  import Calendar from "./lib/features/calendar/Calendar.svelte";
  import Sidebar from "./lib/features/sidebar/Sidebar.svelte";
  import { calendar, showMonth, showToday } from "./lib/state/calendar.svelte";
  import { theme, setTheme } from "./lib/state/theme.svelte";
  import { vault, loadVault } from "./lib/state/vault.svelte";
  import { AERO_LEVELS } from "./lib/theme/prefs";
  import Button from "./lib/ui/Button.svelte";
  import ButtonGroup from "./lib/ui/ButtonGroup.svelte";
  import GlassWindow from "./lib/ui/GlassWindow.svelte";
  import Panel from "./lib/ui/Panel.svelte";

  onMount(loadVault);

  const monthName = $derived(
    new Date(Date.UTC(calendar.month.year, calendar.month.month, 1)).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
  );
</script>

<GlassWindow title="TimeBender" subtitle={vault.data?.vault_name ?? "…"}>
  {#snippet toolbar()}
    <Button aria-label="Previous month" onclick={() => showMonth(-1)}>‹</Button>
    <span class="month" aria-live="polite">{monthName}</span>
    <Button aria-label="Next month" onclick={() => showMonth(1)}>›</Button>
    <Button onclick={showToday}>Today</Button>
    <span class="spacer"></span>
    <ButtonGroup label="Bar style">
      <Button pressed={theme.bars === "gloss"} onclick={() => setTheme({ bars: "gloss" })}>
        Glossy
      </Button>
      <Button pressed={theme.bars === "flat"} onclick={() => setTheme({ bars: "flat" })}>
        Flat
      </Button>
    </ButtonGroup>
    <ButtonGroup label="Aero intensity">
      {#each AERO_LEVELS as level (level)}
        <Button pressed={theme.aero === level} onclick={() => setTheme({ aero: level })}>
          Aero {level}
        </Button>
      {/each}
    </ButtonGroup>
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
        <Calendar projects={vault.data.projects} tasks={vault.data.tasks} />
      </div>
    {/if}
  </Panel>
</GlassWindow>

<style>
  .spacer {
    flex: 1;
  }
  .month {
    min-width: 9.5em;
    text-align: center;
    font-size: var(--text-lg);
    font-weight: 600;
    color: var(--text-on-glass);
  }
  .layout {
    display: flex;
    align-items: stretch;
    max-height: calc(100vh - 150px);
    min-height: 420px;
    overflow-y: auto; /* one scroll area: sidebar rows and calendar lanes move together */
  }
  .layout :global(.sidebar) {
    border-right: 1px solid var(--grid-line);
  }
  .note {
    margin: 0;
    padding: var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
</style>
