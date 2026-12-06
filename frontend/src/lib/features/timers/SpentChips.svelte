<!-- Time spent as chips (Today, History): one row per project in its colour, one per task,
     most time first. -->
<script lang="ts">
  import type { Spent } from "../../api/types";
  import { pinColor } from "../../domain/sidebar";
  import { formatDuration } from "../../domain/timers";
  import { spentList } from "../../domain/today";
  import { sidebar } from "../../state/sidebar.svelte";

  interface Props {
    spent: Spent;
    projectTitle: (key: string) => string;
    taskTitle: (id: string) => string;
  }

  let { spent, projectTitle, taskTitle }: Props = $props();

  const byProject = $derived(spentList(spent.by_project, projectTitle));
  const byTask = $derived(spentList(spent.by_task, taskTitle));
</script>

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

<style>
  .spent {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-top: var(--space-2);
  }
  ul {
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
  .dot {
    width: 8px;
    height: 8px;
    flex: none;
    border-radius: 50%;
    background: var(--c, var(--accent));
  }
  .t {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
</style>
