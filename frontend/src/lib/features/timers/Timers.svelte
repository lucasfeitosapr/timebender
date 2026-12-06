<!-- Running timers (milestone 2, step 03): a strip above both views. The session timer
     first (at most one), then every running task timer, oldest first. Calm: "since 09:14 ·
     1 h 5 min", updated every 15 s, no ticking seconds. Stop now, or "Stopped at…" for a
     forgotten one. Diagram: docs/logic/timers-ui.md -->
<script lang="ts">
  import { onMount } from "svelte";
  import type { Entry } from "../../api/types";
  import {
    elapsedSeconds,
    entryLabel,
    formatDuration,
    sinceLabel,
    splitRunning,
    stopAt,
  } from "../../domain/timers";
  import {
    clearTimerError,
    loadTimers,
    serverNow,
    startTimer,
    stopTimer,
    tick,
    timers,
  } from "../../state/timers.svelte";
  import Button from "../../ui/Button.svelte";

  const TICK_MS = 15_000;

  const split = $derived(splitRunning(timers.day?.running ?? []));
  const now = $derived(new Date(serverNow()));

  // "Stopped at…": one entry at a time gets the time field.
  let editing: string | null = $state(null);
  let stopText = $state("");
  let stopError: string | null = $state(null);

  const pad = (n: number): string => String(n).padStart(2, "0");

  function openStopAt(e: Entry): void {
    editing = e.id;
    stopText = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    stopError = null;
    clearTimerError();
  }

  function closeStopAt(): void {
    editing = null;
    stopError = null;
  }

  async function saveStopAt(e: Entry): Promise<void> {
    const at = stopAt(stopText, e, new Date(serverNow()));
    if ("error" in at) {
      stopError = at.error;
      return;
    }
    if (await stopTimer(e.id, at.ok)) closeStopAt();
  }

  onMount(() => {
    void loadTimers();
    const every = setInterval(tick, TICK_MS);
    // Back to the window (another tab may have changed the log): ask the server again.
    const refresh = (): void => {
      if (document.visibilityState === "visible") void loadTimers();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(every);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  });
</script>

{#snippet row(e: Entry)}
  <li
    class="timer"
    class:session={e.kind === "session"}
    class:loose={e.kind === "task" && !e.task_id && !e.project}
  >
    <span class="dot" aria-hidden="true"></span>
    <span class="what" title={e.note ?? undefined}>{entryLabel(e)}</span>
    <span class="since">
      since {sinceLabel(e.start, now)} · {formatDuration(elapsedSeconds(e, now.getTime()))}
    </span>
    {#if editing === e.id}
      <form
        class="stop-at"
        onsubmit={(ev) => {
          ev.preventDefault();
          void saveStopAt(e);
        }}
      >
        <label>
          Stopped at
          <input type="time" bind:value={stopText} required aria-invalid={stopError !== null} />
        </label>
        <Button type="submit" disabled={timers.busy}>Save</Button>
        <Button onclick={closeStopAt}>Cancel</Button>
        {#if stopError}<span class="err" role="alert">{stopError}</span>{/if}
      </form>
    {:else}
      <Button disabled={timers.busy} onclick={() => stopTimer(e.id)}>Stop</Button>
      <button type="button" class="link" onclick={() => openStopAt(e)}>Stopped at…</button>
    {/if}
  </li>
{/snippet}

<section class="timers" aria-label="Timers">
  <ul>
    {#if split.session}
      {@render row(split.session)}
    {/if}
    {#each split.timers as e (e.id)}
      {@render row(e)}
    {/each}
    {#if timers.day && !split.session && split.timers.length === 0}
      <li class="calm">Nothing running.</li>
    {/if}
  </ul>
  <div class="actions">
    <Button disabled={timers.busy} onclick={() => startTimer("task")}>▶ Start timer</Button>
    {#if !split.session}
      <Button disabled={timers.busy} onclick={() => startTimer("session")}>Start session</Button>
    {/if}
  </div>
  {#if timers.error}
    <p class="err" role="alert">{timers.error}</p>
  {/if}
</section>

<style>
  .timers {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
    padding: var(--space-1) var(--space-2);
    font-size: var(--text-sm);
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: calc(var(--radius-window) - 3px);
  }
  ul {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .timer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-height: 30px;
  }
  .dot {
    width: 8px;
    height: 8px;
    flex: none;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent);
  }
  .session .dot {
    background: var(--text-on-glass);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--text-on-glass) 18%, transparent);
  }
  .what {
    font-weight: 600;
    color: var(--text-ink);
    max-width: 32em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .loose .what {
    font-weight: 400;
    font-style: italic;
    color: var(--text-muted);
  }
  .since {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .link {
    padding: 0;
    font: inherit;
    font-size: var(--text-xs);
    color: var(--text-muted);
    text-decoration: underline;
    background: none;
    border: none;
    cursor: pointer;
  }
  .link:hover {
    color: var(--text-ink);
  }
  .stop-at {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .stop-at label {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--text-muted);
  }
  input {
    font: inherit;
    padding: 2px 6px;
    color: var(--text-ink);
    background: var(--surface-content);
    border: 1px solid var(--button-border);
    border-radius: var(--radius-sm);
  }
  .calm {
    min-height: 30px;
    display: flex;
    align-items: center;
    color: var(--text-muted);
  }
  .actions {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-height: 30px;
  }
  .err {
    margin: 0;
    color: var(--danger);
    font-size: var(--text-xs);
  }
  .timers > .err {
    flex-basis: 100%;
  }
</style>
