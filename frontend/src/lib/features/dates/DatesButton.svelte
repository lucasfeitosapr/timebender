<!-- A small calendar button next to ▶ on cards and sidebar rows (milestone 3, step 04):
     opens the date editor. Shows on hover or keyboard focus, like TaskTimer. -->
<script lang="ts">
  import type { Task } from "../../api/types";
  import { describeDates } from "../../domain/dateedit";
  import { openDates } from "../../state/dates.svelte";

  let { task }: { task: Task } = $props();
</script>

<button
  type="button"
  class="db"
  aria-label="Dates of {task.title}: {describeDates(task.start, task.end)}. Change"
  title="Set or change the dates"
  onclick={(ev) => {
    ev.stopPropagation();
    openDates(task);
  }}
>
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
    <rect x="1.5" y="3" width="13" height="11.5" rx="2" fill="none" stroke="currentColor" />
    <path d="M1.5 6.5h13M5 1.5v3M11 1.5v3" stroke="currentColor" fill="none" />
  </svg>
</button>

<style>
  .db {
    flex: none;
    width: 20px;
    height: 20px;
    padding: 0;
    display: inline-grid;
    place-items: center;
    color: var(--accent);
    background: var(--surface-content);
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    border-radius: 50%;
    cursor: pointer;
    opacity: 0;
    transition: opacity var(--dur-fast) var(--ease);
  }
  :global(:hover) > .db,
  .db:focus-visible {
    opacity: 1;
  }
</style>
