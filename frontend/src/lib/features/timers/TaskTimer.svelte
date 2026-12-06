<!-- ▶ on a task (step 04): board cards, "not planned yet" cards, sidebar task rows; or on a
     project alone (sidebar project rows: pass `project` instead of `taskId`). Shows on hover
     or keyboard focus; while it has a running timer it stays visible as ■ and stops that timer
     (the newest, if there are several). Diagram: docs/logic/start-anywhere.md -->
<script lang="ts">
  import { runningFor, runningOnProject } from "../../domain/attach";
  import { startOnProject, startOnTask, stopTimer, timers } from "../../state/timers.svelte";

  type Props = { title: string } & (
    { taskId: string; project?: never } | { project: string; taskId?: never }
  );

  let { taskId, project, title }: Props = $props();

  const running = $derived.by(() => {
    const all = timers.day?.running ?? [];
    return taskId !== undefined ? runningFor(taskId, all) : runningOnProject(project ?? "", all);
  });

  function toggle(ev: MouseEvent): void {
    ev.stopPropagation();
    if (running) void stopTimer(running.id);
    else if (taskId !== undefined) void startOnTask(taskId);
    else if (project !== undefined) void startOnProject(project);
  }
</script>

<button
  type="button"
  class="tt"
  class:running={running !== null}
  disabled={timers.busy}
  aria-label={running ? `Stop the timer on ${title}` : `Start a timer on ${title}`}
  title={running ? "Stop this timer" : "Start a timer"}
  onclick={toggle}
>
  {running ? "■" : "▶"}
</button>

<style>
  .tt {
    flex: none;
    width: 20px;
    height: 20px;
    padding: 0;
    display: inline-grid;
    place-items: center;
    font-size: 9px;
    line-height: 1;
    color: var(--accent);
    background: var(--surface-content);
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    border-radius: 50%;
    cursor: pointer;
    opacity: 0;
    transition: opacity var(--dur-fast) var(--ease);
  }
  :global(:hover) > .tt,
  .tt:focus-visible,
  .tt.running {
    opacity: 1;
  }
  .tt.running {
    color: white;
    background: var(--accent);
  }
  .tt:disabled {
    cursor: default;
  }
</style>
