<!-- Today (milestone 2, step 05): opened from "Today · 2 h" in the timers strip. Time spent
     today (tasks, session, per project, per task), then the day's entries newest first: edit
     times, note and what is attached, continue, delete with undo; add a past entry by hand.
     Diagram: docs/logic/today.md -->
<script lang="ts">
  import type { Entry, Project, Task } from "../../api/types";
  import { bodyOf, choiceOf } from "../../domain/attach";
  import { pinColor } from "../../domain/sidebar";
  import { elapsedSeconds, entryLabel, formatDuration } from "../../domain/timers";
  import {
    clockTime,
    liveSpent,
    newestFirst,
    pastEntryBody,
    retimeBody,
    spentList,
  } from "../../domain/today";
  import { sidebar } from "../../state/sidebar.svelte";
  import {
    addPastEntry,
    attachTimer,
    clearTimerError,
    continueTimer,
    deleteTimer,
    noteTimer,
    retimeTimer,
    serverNow,
    timers,
    undoDelete,
  } from "../../state/timers.svelte";
  import Button from "../../ui/Button.svelte";
  import AttachSelect from "./AttachSelect.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  const titles = $derived(new Map(projects.map((p) => [p.key, p.title])));
  const taskTitles = $derived(new Map(tasks.map((t) => [t.id, t.title])));
  const projectTitle = (key: string): string => titles.get(key) ?? key;

  const now = $derived(new Date(serverNow()));
  const day = $derived(timers.day);
  const spent = $derived(
    day ? liveSpent(day.spent, day.running, (serverNow() - Date.parse(day.now)) / 1000) : null,
  );
  const byProject = $derived(spent ? spentList(spent.by_project, projectTitle) : []);
  const byTask = $derived(
    spent && day
      ? spentList(spent.by_task, (id) => {
          const hit = day.entries.find((e) => e.task_id === id);
          return taskTitles.get(id) ?? hit?.task_title ?? id;
        })
      : [],
  );
  const entries = $derived(day ? newestFirst(day.entries) : []);
  const dateLabel = $derived(
    day
      ? new Date(`${day.date}T12:00:00`).toLocaleDateString("en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })
      : "",
  );

  const dotColor = (e: Entry): string | undefined =>
    e.kind === "task" && e.project ? pinColor(sidebar.pins.projects[e.project]) : undefined;

  // --- Editing one entry ---
  let editing: string | null = $state(null);
  let startText = $state("");
  let stopText = $state("");
  let noteText = $state("");
  let choice = $state("none");
  let formError: string | null = $state(null);

  function edit(e: Entry): void {
    editing = e.id;
    startText = clockTime(e.start);
    stopText = e.stop ? clockTime(e.stop) : "";
    noteText = e.note ?? "";
    choice = choiceOf(e);
    formError = null;
    adding = false;
    clearTimerError();
  }

  function closeEdit(): void {
    editing = null;
    formError = null;
  }

  /** Only what changed is sent: times, then note, then what is attached. */
  async function saveEdit(e: Entry): Promise<void> {
    const times = retimeBody(e, startText, stopText, new Date(serverNow()));
    if ("error" in times) {
      formError = times.error;
      return;
    }
    const sameStart = clockTime(e.start) === startText.trim();
    const sameStop = e.stop === null || clockTime(e.stop) === stopText.trim();
    if (!(sameStart && sameStop) && !(await retimeTimer(e.id, times.ok))) return;
    if (noteText.trim() !== (e.note ?? "") && !(await noteTimer(e.id, noteText))) return;
    if (e.kind === "task" && choice !== choiceOf(e) && !(await attachTimer(e.id, bodyOf(choice))))
      return;
    closeEdit();
  }

  // --- Adding a past entry ---
  let adding = $state(false);

  function openAdd(): void {
    adding = true;
    editing = null;
    const back = new Date(serverNow() - 30 * 60_000);
    startText = clockTime(back.toISOString());
    stopText = clockTime(new Date(serverNow()).toISOString());
    noteText = "";
    choice = "none";
    formError = null;
    clearTimerError();
  }

  async function saveAdd(): Promise<void> {
    if (!day) return;
    const times = pastEntryBody(day.date, startText, stopText, new Date(serverNow()));
    if ("error" in times) {
      formError = times.error;
      return;
    }
    const note = noteText.trim();
    const ok = await addPastEntry({
      ...times.ok,
      ...bodyOf(choice),
      note: note === "" ? null : note,
    });
    if (ok) adding = false;
  }

  const range = (e: Entry): string => `${clockTime(e.start)}–${e.stop ? clockTime(e.stop) : "now"}`;
</script>

{#snippet fields(e: Entry | null)}
  <label class="field">
    From <input type="time" bind:value={startText} required />
  </label>
  {#if e === null || e.stop !== null}
    <label class="field">
      to <input type="time" bind:value={stopText} required />
    </label>
  {/if}
  {#if e === null || e.kind === "task"}
    <AttachSelect {projects} {tasks} bind:value={choice} keep={e?.task_id ?? null} />
  {/if}
  <label class="field grow">
    <span class="sr-only">Note</span>
    <input type="text" placeholder="Note" bind:value={noteText} />
  </label>
{/snippet}

<section class="today" aria-label="Today">
  <header>
    <h2>Today · {dateLabel}</h2>
    {#if spent}
      <p class="totals">
        On tasks <strong>{formatDuration(spent.tasks)}</strong>
        {#if spent.session > 0}
          · Session <strong>{formatDuration(spent.session)}</strong>
        {/if}
      </p>
    {/if}
    {#if timers.undo}
      <p class="undo" role="status">
        Deleted “{timers.undo.label}”.
        <button type="button" class="link" onclick={() => undoDelete()}>Undo</button>
      </p>
    {/if}
  </header>

  {#if byProject.length > 0 || byTask.length > 0}
    <div class="spent">
      {#if byProject.length > 0}
        <ul aria-label="Spent per project">
          {#each byProject as r (r.key)}
            <li class="chip" style:--c={pinColor(sidebar.pins.projects[r.key])}>
              <span class="dot" aria-hidden="true"></span>{r.label}
              <span class="t">{formatDuration(r.seconds)}</span>
            </li>
          {/each}
        </ul>
      {/if}
      {#if byTask.length > 0}
        <ul aria-label="Spent per task">
          {#each byTask as r (r.key)}
            <li class="chip task">{r.label} <span class="t">{formatDuration(r.seconds)}</span></li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}

  <ol class="entries">
    {#each entries as e (e.id)}
      <li class="entry" class:running={e.running} class:session={e.kind === "session"}>
        {#if editing === e.id}
          <form
            class="edit"
            onsubmit={(ev) => {
              ev.preventDefault();
              void saveEdit(e);
            }}
          >
            {@render fields(e)}
            <Button type="submit" disabled={timers.busy}>Save</Button>
            <Button onclick={closeEdit}>Cancel</Button>
            {#if formError}<span class="err" role="alert">{formError}</span>{/if}
          </form>
        {:else}
          <span class="range">{range(e)}</span>
          <span class="dot" aria-hidden="true" style:--dot={dotColor(e)}></span>
          <span class="what" class:loose={e.kind === "task" && !e.task_id && !e.project}>
            {entryLabel(e, projectTitle)}
          </span>
          {#if e.task_title && e.project}<span class="proj">{projectTitle(e.project)}</span>{/if}
          {#if e.note}<span class="note">{e.note}</span>{/if}
          <span class="dur">{formatDuration(elapsedSeconds(e, now.getTime()))}</span>
          <span class="acts">
            <button type="button" class="link" onclick={() => edit(e)}>Edit</button>
            {#if !e.running}
              <button
                type="button"
                class="link"
                disabled={timers.busy}
                onclick={() => continueTimer(e.id)}
              >
                Continue
              </button>
            {/if}
            <button
              type="button"
              class="link"
              disabled={timers.busy}
              onclick={() => deleteTimer(e.id, entryLabel(e, projectTitle))}
            >
              Delete
            </button>
          </span>
        {/if}
      </li>
    {:else}
      <li class="calm">No time recorded today yet.</li>
    {/each}
  </ol>

  <footer>
    {#if adding}
      <form
        class="edit"
        aria-label="Add a past entry"
        onsubmit={(ev) => {
          ev.preventDefault();
          void saveAdd();
        }}
      >
        {@render fields(null)}
        <Button type="submit" disabled={timers.busy}>Add</Button>
        <Button onclick={() => (adding = false)}>Cancel</Button>
        {#if formError}<span class="err" role="alert">{formError}</span>{/if}
      </form>
    {:else}
      <button type="button" class="link" onclick={openAdd}>+ Add a past entry</button>
    {/if}
  </footer>
</section>

<style>
  .today {
    margin-bottom: var(--space-2);
    padding: var(--space-2) var(--space-3);
    font-size: var(--text-sm);
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: calc(var(--radius-window) - 3px);
    max-height: 42vh;
    overflow-y: auto;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-3);
  }
  h2 {
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--text-on-glass);
  }
  .totals,
  .undo {
    margin: 0;
    color: var(--text-muted);
  }
  .totals strong {
    color: var(--text-ink);
    font-weight: 600;
  }
  .spent {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-top: var(--space-2);
  }
  .spent ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--c, var(--accent)) 12%, var(--surface-content));
    border: 1px solid color-mix(in srgb, var(--c, var(--accent)) 35%, transparent);
    color: var(--text-ink);
  }
  .chip.task {
    background: var(--surface-content);
    border-color: var(--grid-line);
  }
  .chip .dot {
    --dot: var(--c);
  }
  .t {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .entries {
    list-style: none;
    margin: var(--space-2) 0 0;
    padding: 0;
    border-top: 1px solid var(--grid-line);
  }
  .entry {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-height: 32px;
    padding: 2px 0;
    border-bottom: 1px solid var(--grid-line);
  }
  .range {
    width: 7.5em;
    flex: none;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .dot {
    width: 8px;
    height: 8px;
    flex: none;
    border-radius: 50%;
    background: var(--dot, var(--accent));
  }
  .session .dot {
    background: var(--text-on-glass);
  }
  .what {
    font-weight: 600;
    color: var(--text-ink);
  }
  .what.loose {
    font-weight: 400;
    font-style: italic;
    color: var(--text-muted);
  }
  .proj,
  .note {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .note {
    font-style: italic;
  }
  .dur {
    margin-left: auto;
    color: var(--text-ink);
    font-variant-numeric: tabular-nums;
  }
  .running .dur {
    color: var(--accent);
    font-weight: 600;
  }
  .acts {
    display: flex;
    gap: var(--space-2);
    min-width: 11em;
    justify-content: flex-end;
  }
  .edit {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1) 0;
  }
  .field {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--text-muted);
  }
  .field.grow {
    flex: 1;
    min-width: 10em;
  }
  .field.grow input {
    width: 100%;
  }
  input {
    font: inherit;
    padding: 2px 6px;
    color: var(--text-ink);
    background: var(--surface-content);
    border: 1px solid var(--button-border);
    border-radius: var(--radius-sm);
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
  .link:disabled {
    cursor: default;
    opacity: 0.6;
  }
  .undo .link {
    font-size: var(--text-sm);
    color: var(--accent);
  }
  .calm {
    padding: var(--space-2) 0;
    color: var(--text-muted);
  }
  footer {
    padding-top: var(--space-2);
  }
  .err {
    color: var(--danger);
    font-size: var(--text-xs);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
