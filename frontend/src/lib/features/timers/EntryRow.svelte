<!-- One entry in a list (Today, step 05; History, step 06b): "09:00–10:00", what it is about,
     project, note, duration; Edit (only what changed is sent), Continue, Pin / Unpin, Delete
     (with Undo in the strip). Diagrams: docs/logic/today.md, docs/logic/history.md -->
<script lang="ts">
  import type { Entry, Project, Task } from "../../api/types";
  import { bodyOf, choiceOf } from "../../domain/attach";
  import { pinOf } from "../../domain/pins";
  import { pinColor } from "../../domain/sidebar";
  import { elapsedSeconds, entryLabel, formatDuration } from "../../domain/timers";
  import { clockTime, retimeBody } from "../../domain/today";
  import { isPinned, togglePinFor } from "../../state/pins.svelte";
  import { sidebar } from "../../state/sidebar.svelte";
  import {
    attachTimer,
    clearTimerError,
    continueTimer,
    deleteTimer,
    noteTimer,
    retimeTimer,
    serverNow,
    timers,
  } from "../../state/timers.svelte";
  import Button from "../../ui/Button.svelte";
  import EntryFields from "./EntryFields.svelte";

  interface Props {
    entry: Entry;
    projects: readonly Project[];
    tasks: readonly Task[];
    projectTitle: (key: string) => string;
    /** Called when editing opens, so a list can close its other forms. */
    onedit?: () => void;
  }

  let { entry: e, projects, tasks, projectTitle, onedit }: Props = $props();

  const now = $derived(serverNow());
  const dotColor = $derived(
    e.kind === "task" && e.project ? pinColor(sidebar.pins.projects[e.project]) : undefined,
  );
  const canPin = $derived(pinOf(e) !== null);
  const pinned = $derived(isPinned(e));

  let editing = $state(false);
  let startText = $state("");
  let stopText = $state("");
  let noteText = $state("");
  let choice = $state("none");
  let formError: string | null = $state(null);

  function edit(): void {
    startText = clockTime(e.start);
    stopText = e.stop ? clockTime(e.stop) : "";
    noteText = e.note ?? "";
    choice = choiceOf(e);
    formError = null;
    clearTimerError();
    editing = true;
    onedit?.();
  }

  /** Only what changed is sent: times, then note, then what is attached. */
  async function save(): Promise<void> {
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
    editing = false;
  }

  const range = $derived(`${clockTime(e.start)}–${e.stop ? clockTime(e.stop) : "now"}`);
</script>

<li class="entry" class:running={e.running} class:session={e.kind === "session"}>
  {#if editing}
    <form
      class="edit"
      onsubmit={(ev) => {
        ev.preventDefault();
        void save();
      }}
    >
      <EntryFields
        {projects}
        {tasks}
        entry={e}
        bind:startText
        bind:stopText
        bind:noteText
        bind:choice
      />
      <Button type="submit" disabled={timers.busy}>Save</Button>
      <Button onclick={() => (editing = false)}>Cancel</Button>
      {#if formError}<span class="err" role="alert">{formError}</span>{/if}
    </form>
  {:else}
    <span class="range">{range}</span>
    <span class="dot" aria-hidden="true" style:--dot={dotColor}></span>
    <span class="what" class:loose={e.kind === "task" && !e.task_id && !e.project}>
      {entryLabel(e, projectTitle)}
    </span>
    {#if e.task_title && e.project}<span class="proj">{projectTitle(e.project)}</span>{/if}
    {#if e.note}<span class="note">{e.note}</span>{/if}
    <span class="dur">{formatDuration(elapsedSeconds(e, now))}</span>
    <span class="acts">
      <button type="button" class="link" onclick={edit}>Edit</button>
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
      {#if canPin}
        <button
          type="button"
          class="link"
          aria-pressed={pinned}
          title={pinned ? "Take it off the strip" : "Keep it in the strip, one ▶ away"}
          onclick={() => togglePinFor(e)}
        >
          {pinned ? "Unpin" : "Pin"}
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

<style>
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
    min-width: 13em;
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
  .link[aria-pressed="true"] {
    color: var(--accent);
  }
  .err {
    color: var(--danger);
    font-size: var(--text-xs);
  }
</style>
