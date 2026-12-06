<script lang="ts">
  // Calendar view: sidebar + month calendar in one scroll area so their rows line up, the
  // "not planned yet" list on the right (06b). Board view (07) swaps the main area.
  // The timers strip (M2 step 03) sits above every view; "Today" (05) opens under it.
  // History (M2 06b) is a third view: weeks or months of time, summed.
  // Dates (M3 04): one editor dialog for every view, its "… Undo" line under the timers.
  import { onMount } from "svelte";
  import Board from "./lib/features/board/Board.svelte";
  import Calendar from "./lib/features/calendar/Calendar.svelte";
  import DateEditor from "./lib/features/dates/DateEditor.svelte";
  import DatesStrip from "./lib/features/dates/DatesStrip.svelte";
  import NotPlanned from "./lib/features/notplanned/NotPlanned.svelte";
  import Sidebar from "./lib/features/sidebar/Sidebar.svelte";
  import History from "./lib/features/timers/History.svelte";
  import Timers from "./lib/features/timers/Timers.svelte";
  import Today from "./lib/features/timers/Today.svelte";
  import { calendarLabel, moveCalendar, setZoom, showToday } from "./lib/state/calendar.svelte";
  import { ZOOMS } from "./lib/domain/zoom";
  import { theme, setTheme } from "./lib/state/theme.svelte";
  import { vault, loadVault, startVaultRefresh } from "./lib/state/vault.svelte";
  import { setView, view } from "./lib/state/view.svelte";
  import { AERO_LEVELS } from "./lib/theme/prefs";
  import Button from "./lib/ui/Button.svelte";
  import ButtonGroup from "./lib/ui/ButtonGroup.svelte";
  import GlassWindow from "./lib/ui/GlassWindow.svelte";
  import Panel from "./lib/ui/Panel.svelte";

  onMount(() => {
    void loadVault();
    return startVaultRefresh(); // step 07: reloads by itself when notes change
  });

  const shownLabel = $derived(calendarLabel());
  const stepName = $derived(
    view.calendarZoom === "month" ? "month" : view.calendarZoom === "week" ? "week" : "two weeks",
  );
</script>

<GlassWindow title="TimeBender" subtitle={vault.data?.vault_name ?? "…"}>
  {#snippet toolbar()}
    <ButtonGroup label="View">
      <Button pressed={view.mode === "calendar"} onclick={() => setView({ mode: "calendar" })}>
        Calendar
      </Button>
      <Button pressed={view.mode === "board"} onclick={() => setView({ mode: "board" })}>
        Board
      </Button>
      <Button pressed={view.mode === "history"} onclick={() => setView({ mode: "history" })}>
        History
      </Button>
    </ButtonGroup>
    {#if view.mode === "calendar"}
      <Button aria-label="Previous {stepName}" onclick={() => moveCalendar(-1)}>‹</Button>
      <span class="month" aria-live="polite">{shownLabel}</span>
      <Button aria-label="Next {stepName}" onclick={() => moveCalendar(1)}>›</Button>
      <Button onclick={showToday}>Today</Button>
      <!-- step 06c: zoom levels (item 37) -->
      <ButtonGroup label="Zoom">
        {#each ZOOMS as z (z.zoom)}
          <Button pressed={view.calendarZoom === z.zoom} onclick={() => setZoom(z.zoom)}>
            {z.label}
          </Button>
        {/each}
      </ButtonGroup>
    {/if}
    <span class="spacer"></span>
    {#if view.mode === "calendar"}
      <Button pressed={view.notPlanned} onclick={() => setView({ notPlanned: !view.notPlanned })}>
        Not planned yet
      </Button>
      <Button pressed={view.lastEdited} onclick={() => setView({ lastEdited: !view.lastEdited })}>
        Last edited
      </Button>
    {/if}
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

  <Timers projects={vault.data?.projects ?? []} tasks={vault.data?.tasks ?? []} />
  <DatesStrip />
  <DateEditor />
  {#if view.todayOpen}
    <Today projects={vault.data?.projects ?? []} tasks={vault.data?.tasks ?? []} />
  {/if}

  <div class="workspace">
    <div class="main">
      <Panel>
        {#if vault.error}
          <p class="note">
            Backend not reachable ({vault.error}). Is <code>python -m timebender</code> running?
          </p>
        {:else if !vault.data}
          <p class="note">Reading the vault…</p>
        {:else if view.mode === "history"}
          <History projects={vault.data.projects} tasks={vault.data.tasks} />
        {:else if view.mode === "board"}
          <Board projects={vault.data.projects} tasks={vault.data.tasks} />
        {:else}
          <div class="layout">
            <Sidebar projects={vault.data.projects} tasks={vault.data.tasks} />
            <Calendar projects={vault.data.projects} tasks={vault.data.tasks} />
          </div>
        {/if}
      </Panel>
    </div>
    {#if vault.data && view.mode === "calendar" && view.notPlanned}
      <NotPlanned projects={vault.data.projects} tasks={vault.data.tasks} />
    {/if}
  </div>
</GlassWindow>

<style>
  .spacer {
    flex: 1;
  }
  .month {
    min-width: 11.5em;
    text-align: center;
    font-size: var(--text-lg);
    font-weight: 600;
    color: var(--text-on-glass);
  }
  .workspace {
    display: flex;
    gap: var(--space-2);
    align-items: stretch;
    max-height: calc(100vh - 150px);
  }
  .main {
    flex: 1;
    min-width: 0;
  }
  .layout {
    display: flex;
    align-items: stretch;
    max-height: calc(100vh - 150px);
    min-height: 420px;
    /* one scroll area: sidebar rows and calendar lanes move together. Week and 2 weeks are
       wider than the screen and scroll sideways (M3 06c); the project list stays put. */
    overflow: auto;
    /* the calendar places the scroll itself when it redraws days; no browser nudging */
    overflow-anchor: none;
  }
  .layout :global(.sidebar) {
    position: sticky;
    left: 0;
    z-index: 6;
    background: var(--surface-content);
    border-right: 1px solid var(--grid-line);
  }
  .note {
    margin: 0;
    padding: var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
</style>
