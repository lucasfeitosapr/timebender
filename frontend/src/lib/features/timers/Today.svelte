<!-- Today (milestone 2, step 05): opened from "Today · 2 h" in the timers strip. Time spent
     today (tasks, session, per project, per task), then the day's entries newest first
     (EntryRow: edit, continue, pin, delete), and "+ Add a past entry". Undo lives in the
     strip (06b). Diagram: docs/logic/today.md -->
<script lang="ts">
  import type { Project, Task } from "../../api/types";
  import { bodyOf } from "../../domain/attach";
  import { formatDuration } from "../../domain/timers";
  import { clockTime, liveSpent, newestFirst, pastEntryBody } from "../../domain/today";
  import { addPastEntry, clearTimerError, serverNow, timers } from "../../state/timers.svelte";
  import Button from "../../ui/Button.svelte";
  import EntryFields from "./EntryFields.svelte";
  import EntryRow from "./EntryRow.svelte";
  import SpentChips from "./SpentChips.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  const titles = $derived(new Map(projects.map((p) => [p.key, p.title])));
  const taskTitles = $derived(new Map(tasks.map((t) => [t.id, t.title])));
  const projectTitle = (key: string): string => titles.get(key) ?? key;

  const day = $derived(timers.day);
  const spent = $derived(
    day ? liveSpent(day.spent, day.running, (serverNow() - Date.parse(day.now)) / 1000) : null,
  );
  const taskTitle = (id: string): string =>
    taskTitles.get(id) ?? day?.entries.find((e) => e.task_id === id)?.task_title ?? id;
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

  // --- Adding a past entry ---
  let adding = $state(false);
  let startText = $state("");
  let stopText = $state("");
  let noteText = $state("");
  let choice = $state("none");
  let formError: string | null = $state(null);

  function openAdd(): void {
    startText = clockTime(new Date(serverNow() - 30 * 60_000).toISOString());
    stopText = clockTime(new Date(serverNow()).toISOString());
    noteText = "";
    choice = "none";
    formError = null;
    clearTimerError();
    adding = true;
  }

  async function saveAdd(): Promise<void> {
    if (!day) return;
    const times = pastEntryBody(day.date, startText, stopText, new Date(serverNow()));
    if ("error" in times) {
      formError = times.error;
      return;
    }
    const note = noteText.trim();
    const ok = await addPastEntry({ ...times.ok, ...bodyOf(choice), note: note || null });
    if (ok) adding = false;
  }
</script>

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
  </header>

  {#if spent}
    <SpentChips {spent} {projectTitle} {taskTitle} />
  {/if}

  <ol class="entries">
    {#each entries as e (e.id)}
      <EntryRow entry={e} {projects} {tasks} {projectTitle} onedit={() => (adding = false)} />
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
        <EntryFields
          {projects}
          {tasks}
          entry={null}
          bind:startText
          bind:stopText
          bind:noteText
          bind:choice
        />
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
  .totals {
    margin: 0;
    color: var(--text-muted);
  }
  .totals strong {
    color: var(--text-ink);
    font-weight: 600;
  }
  .entries {
    list-style: none;
    margin: var(--space-2) 0 0;
    padding: 0;
    border-top: 1px solid var(--grid-line);
  }
  .calm {
    padding: var(--space-2) 0;
    color: var(--text-muted);
  }
  footer {
    padding-top: var(--space-2);
  }
  .edit {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1) 0;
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
  .err {
    color: var(--danger);
    font-size: var(--text-xs);
  }
</style>
