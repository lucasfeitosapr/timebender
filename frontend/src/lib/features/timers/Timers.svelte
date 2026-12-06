<!-- Running timers (milestone 2, step 03): a strip above both views. The session timer
     first (at most one), then every running task timer, oldest first. Calm: "since 09:14 ·
     1 h 5 min", updated every 15 s, no ticking seconds. Stop now, or "Stopped at…" for a
     forgotten one; "Started at…" fixes a late start (6 dec). Step 04: "Attach…" puts a task or a project on a running timer (or takes
     it off); the dot takes the project colour. Step 06b: pinned timers stay here after they
     stop, one ▶ away (Unpin when done); "Deleted … Undo" shows here. Diagrams:
     docs/logic/timers-ui.md, docs/logic/start-anywhere.md, docs/logic/history.md -->
<script lang="ts">
  import { onMount } from "svelte";
  import type { Entry, Project, Task } from "../../api/types";
  import { bodyOf, choiceOf } from "../../domain/attach";
  import { pinOf, startBodyOf, stripRows, type Pin } from "../../domain/pins";
  import { isPinned, pins, togglePinFor, unpin } from "../../state/pins.svelte";
  import { pinColor } from "../../domain/sidebar";
  import { liveSpent } from "../../domain/today";
  import { setView, view } from "../../state/view.svelte";
  import {
    elapsedSeconds,
    entryLabel,
    formatDuration,
    sinceLabel,
    splitRunning,
    startAt,
    stopAt,
  } from "../../domain/timers";
  import { sidebar } from "../../state/sidebar.svelte";
  import {
    attachTimer,
    clearTimerError,
    loadTimers,
    retimeTimer,
    serverNow,
    startTimer,
    startWith,
    stopTimer,
    tick,
    timers,
    undoDelete,
  } from "../../state/timers.svelte";
  import Button from "../../ui/Button.svelte";
  import AttachSelect from "./AttachSelect.svelte";

  interface Props {
    projects?: readonly Project[];
    tasks?: readonly Task[];
  }

  let { projects = [], tasks = [] }: Props = $props();

  const TICK_MS = 15_000;

  const titles = $derived(new Map(projects.map((p) => [p.key, p.title])));
  const projectTitle = (key: string): string => titles.get(key) ?? key;
  // Today's time, still counting while timers run (the panel itself: Today.svelte).
  const todaySpent = $derived(
    timers.day
      ? liveSpent(
          timers.day.spent,
          timers.day.running,
          (serverNow() - Date.parse(timers.day.now)) / 1000,
        )
      : null,
  );
  const todayTasks = $derived(todaySpent?.tasks ?? 0);
  const taskTitles = $derived(new Map(tasks.map((t) => [t.id, t.title])));

  /** A pin's name: the task's current title (it may have been renamed), the project, the note. */
  const pinLabel = (p: Pin): string =>
    p.task_id
      ? (taskTitles.get(p.task_id) ?? p.label)
      : p.project
        ? projectTitle(p.project)
        : p.label;
  /** Time on what the pin is about today; null for a note pin (no total kept for notes). */
  const pinToday = (p: Pin): number | null => {
    if (!todaySpent) return null;
    if (p.task_id) return todaySpent.by_task[p.task_id] ?? 0;
    if (p.project) return todaySpent.by_project[p.project] ?? 0;
    return null;
  };
  const pinDot = (p: Pin): string | undefined =>
    p.project ? pinColor(sidebar.pins.projects[p.project]) : undefined;
  const dotColor = (e: Entry): string | undefined =>
    e.kind === "task" && e.project ? pinColor(sidebar.pins.projects[e.project]) : undefined;

  const split = $derived(splitRunning(timers.day?.running ?? []));
  const rows = $derived(stripRows(pins.list, split.timers));
  const now = $derived(new Date(serverNow()));

  // "Started at…", "Stopped at…" or "Attach…": one entry at a time gets the field.
  let editing: { id: string; what: "start" | "stop" | "attach" } | null = $state(null);
  let stopText = $state("");
  let stopError: string | null = $state(null);

  const pad = (n: number): string => String(n).padStart(2, "0");
  const hhmm = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  function openStopAt(e: Entry): void {
    editing = { id: e.id, what: "stop" };
    stopText = hhmm(now);
    stopError = null;
    clearTimerError();
  }

  // Opens on the current start, so a small fix is one nudge away.
  function openStartAt(e: Entry): void {
    editing = { id: e.id, what: "start" };
    stopText = hhmm(new Date(e.start));
    stopError = null;
    clearTimerError();
  }

  async function saveStartAt(e: Entry): Promise<void> {
    const at = startAt(stopText, e, new Date(serverNow()));
    if ("error" in at) {
      stopError = at.error;
      return;
    }
    if ("same" in at || (await retimeTimer(e.id, { start: at.ok }))) closeStopAt();
  }

  function openAttach(e: Entry): void {
    editing = { id: e.id, what: "attach" };
    stopError = null;
    clearTimerError();
  }

  async function saveAttach(e: Entry, choice: string): Promise<void> {
    if (await attachTimer(e.id, bodyOf(choice))) closeStopAt();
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
    <span class="dot" aria-hidden="true" style:--dot={dotColor(e)}></span>
    <span class="what" title={e.note ?? undefined}>{entryLabel(e, projectTitle)}</span>
    {#if e.task_title && e.project}
      <span class="proj">{projectTitle(e.project)}</span>
    {/if}
    <span class="since">
      since {sinceLabel(e.start, now)} · {formatDuration(elapsedSeconds(e, now.getTime()))}
    </span>
    {#if editing?.id === e.id && editing.what === "attach"}
      <span class="attach">
        <AttachSelect
          {projects}
          {tasks}
          value={choiceOf(e)}
          keep={e.task_id}
          disabled={timers.busy}
          onchoose={(choice) => saveAttach(e, choice)}
        />
        <Button onclick={closeStopAt}>Cancel</Button>
      </span>
    {:else if editing?.id === e.id}
      <form
        class="stop-at"
        onsubmit={(ev) => {
          ev.preventDefault();
          void (editing?.what === "start" ? saveStartAt(e) : saveStopAt(e));
        }}
      >
        <label>
          {editing?.what === "start" ? "Started at" : "Stopped at"}
          <input type="time" bind:value={stopText} required aria-invalid={stopError !== null} />
        </label>
        <Button type="submit" disabled={timers.busy}>Save</Button>
        <Button onclick={closeStopAt}>Cancel</Button>
        {#if stopError}<span class="err" role="alert">{stopError}</span>{/if}
      </form>
    {:else}
      <Button disabled={timers.busy} onclick={() => stopTimer(e.id)}>Stop</Button>
      <button type="button" class="link" onclick={() => openStartAt(e)}>Started at…</button>
      <button type="button" class="link" onclick={() => openStopAt(e)}>Stopped at…</button>
      {#if e.kind === "task"}
        <button type="button" class="link" onclick={() => openAttach(e)}>
          {e.task_id || e.project ? "Change…" : "Attach…"}
        </button>
      {/if}
      {#if pinOf(e)}
        {@const pinned = isPinned(e)}
        <button
          type="button"
          class="link"
          aria-pressed={pinned}
          title={pinned ? "Take it off the strip" : "Keep it here after it stops, one ▶ away"}
          onclick={() => togglePinFor(e)}
        >
          {pinned ? "Unpin" : "Pin"}
        </button>
      {/if}
    {/if}
  </li>
{/snippet}

{#snippet idle(p: Pin)}
  {@const spentToday = pinToday(p)}
  <li class="timer idle">
    <span class="dot hollow" aria-hidden="true" style:--dot={pinDot(p)}></span>
    <span class="what" class:noted={!p.task_id && !p.project}>{pinLabel(p)}</span>
    {#if p.task_id && p.project}<span class="proj">{projectTitle(p.project)}</span>{/if}
    {#if spentToday !== null}
      <span class="since">
        {spentToday >= 60 ? `today ${formatDuration(spentToday)}` : "not today yet"}
      </span>
    {/if}
    <Button
      disabled={timers.busy}
      aria-label="Continue {pinLabel(p)}"
      onclick={() => startWith(startBodyOf(p))}
    >
      ▶ Continue
    </Button>
    <button type="button" class="link" onclick={() => unpin(p)}>Unpin</button>
  </li>
{/snippet}

<section class="timers" aria-label="Timers">
  <ul>
    {#if split.session}
      {@render row(split.session)}
    {/if}
    {#each rows as r (r.entry?.id ?? `pin:${r.pin ? pinLabel(r.pin) : ""}`)}
      {#if r.entry}
        {@render row(r.entry)}
      {:else if r.pin}
        {@render idle(r.pin)}
      {/if}
    {/each}
    {#if timers.day && !split.session && rows.length === 0}
      <li class="calm">Nothing running.</li>
    {/if}
  </ul>
  <div class="actions">
    <Button pressed={view.todayOpen} onclick={() => setView({ todayOpen: !view.todayOpen })}>
      Today{todayTasks >= 60 ? ` · ${formatDuration(todayTasks)}` : ""}
    </Button>
    <Button disabled={timers.busy} onclick={() => startTimer("task")}>▶ Start timer</Button>
    {#if !split.session}
      <Button disabled={timers.busy} onclick={() => startTimer("session")}>Start session</Button>
    {/if}
  </div>
  {#if timers.error}
    <p class="err" role="alert">{timers.error}</p>
  {/if}
  {#if timers.undo}
    <p class="undo" role="status">
      Deleted “{timers.undo.label}”.
      <button type="button" class="link undo-link" onclick={() => undoDelete()}>Undo</button>
    </p>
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
    background: var(--dot, var(--accent));
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--dot, var(--accent)) 22%, transparent);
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
  .proj {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .attach {
    display: flex;
    align-items: center;
    gap: var(--space-2);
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
  .idle .what {
    font-weight: 400;
    color: var(--text-ink);
  }
  .what.noted {
    font-style: italic;
  }
  .dot.hollow {
    background: transparent;
    border: 2px solid var(--dot, var(--accent));
    box-shadow: none;
    width: 10px;
    height: 10px;
  }
  .link[aria-pressed="true"] {
    color: var(--accent);
  }
  .undo {
    flex-basis: 100%;
    margin: 0;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .undo-link {
    color: var(--accent);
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
