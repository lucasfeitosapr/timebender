<!-- The fields of one entry (steps 05, 06b): from, to (not on a running entry), what is
     attached (not on the session timer), note. Used to edit an entry and to add a past one. -->
<script lang="ts">
  import type { Entry, Project, Task } from "../../api/types";
  import AttachSelect from "./AttachSelect.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
    /** The entry being edited; null when adding a past entry. */
    entry: Entry | null;
    startText: string;
    stopText: string;
    noteText: string;
    choice: string;
  }

  let {
    projects,
    tasks,
    entry,
    startText = $bindable(),
    stopText = $bindable(),
    noteText = $bindable(),
    choice = $bindable(),
  }: Props = $props();
</script>

<label class="field">
  From <input type="time" bind:value={startText} required />
</label>
{#if entry === null || entry.stop !== null}
  <label class="field">
    to <input type="time" bind:value={stopText} required />
  </label>
{/if}
{#if entry === null || entry.kind === "task"}
  <AttachSelect {projects} {tasks} bind:value={choice} keep={entry?.task_id ?? null} />
{/if}
<label class="field grow">
  <span class="sr-only">Note</span>
  <input type="text" placeholder="Note" bind:value={noteText} />
</label>

<style>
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
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
