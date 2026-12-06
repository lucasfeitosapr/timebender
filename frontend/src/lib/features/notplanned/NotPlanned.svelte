<!-- "Not planned yet" (step 06b): open tasks with no start and no end, grouped by project
     in sidebar order. A pool, not a backlog: no order, no counts of what's "missing".
     Done tasks are hidden (only counted); each project collapses on its own (saved). -->
<script lang="ts">
  import type { Project, Task } from "../../api/types";
  import { groupByProject } from "../../domain/group";
  import { notPlannedGroups } from "../../domain/notplanned";
  import { isResting, orderProjects, pinColor } from "../../domain/sidebar";
  import { sidebar } from "../../state/sidebar.svelte";
  import { dates, TASK_MIME } from "../../state/dates.svelte";
  import { setView, toggleListProject, view } from "../../state/view.svelte";
  import Button from "../../ui/Button.svelte";
  import ButtonGroup from "../../ui/ButtonGroup.svelte";
  import Swatch from "../../ui/Swatch.svelte";
  import DatesButton from "../dates/DatesButton.svelte";
  import TaskTimer from "../timers/TaskTimer.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  const byKey = $derived(new Map(projects.map((p) => [p.key, p])));
  const tasksByProject = $derived(groupByProject(tasks));
  const order = $derived(
    orderProjects(
      projects.map((p) => p.key),
      sidebar.order,
    ),
  );
  const groups = $derived(notPlannedGroups(order, tasksByProject));
  const total = $derived(groups.reduce((n, g) => n + g.open.length, 0));

  const short = (iso: string | null): string =>
    iso
      ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        })
      : "";
</script>

<aside class="not-planned" aria-label="Not planned yet">
  <header>
    <h2>Not planned yet · {total}</h2>
    <p>Open tasks with no start or end. No order, no pressure.</p>
  </header>

  <div class="scroll">
    {#if groups.length === 0}
      <p class="calm">Every open task has a horizon.</p>
    {/if}
    {#each groups as g (g.key ?? "")}
      {@const key = g.key ?? ""}
      {@const open = !view.listCollapsed.includes(key)}
      {@const color = g.key
        ? pinColor(sidebar.pins.projects[g.key], isResting(tasksByProject.get(g.key) ?? []))
        : "var(--project-rest)"}
      <section class="group" style:--c={color}>
        <button
          type="button"
          class="proj"
          aria-expanded={open}
          onclick={() => toggleListProject(key)}
        >
          <span class="chev" class:closed={!open} aria-hidden="true">▾</span>
          <Swatch {color} />
          <span class="name">{g.key ? (byKey.get(g.key)?.title ?? g.key) : "No project"}</span>
          <span class="count">{g.open.length}</span>
        </button>
        {#if open}
          <ul>
            {#each g.open as t (t.id)}
              <li
                class="card"
                class:lifted={dates.dragging === t.id}
                draggable="true"
                title="Drag onto a day, or use the calendar button"
                ondragstart={(ev) => {
                  ev.dataTransfer?.setData(TASK_MIME, t.id);
                  ev.dataTransfer?.setData("text/plain", t.title);
                  if (ev.dataTransfer) ev.dataTransfer.effectAllowed = "copy";
                  dates.dragging = t.id;
                }}
                ondragend={() => (dates.dragging = null)}
              >
                <span class="text">
                  {t.title}
                  {#if t.updated}<span class="edited">edited {short(t.updated)}</span>{/if}
                </span>
                {#if t.status_raw}<span class="chip">{t.status_raw}</span>{/if}
                <DatesButton task={t} />
                <TaskTimer taskId={t.id} title={t.title} />
              </li>
            {/each}
          </ul>
          {#if g.done > 0}
            <p class="hidden-done">+ {g.done} done, hidden</p>
          {/if}
        {/if}
      </section>
    {/each}
  </div>

  <footer>
    <span>Drag a card onto a day, or use its calendar button.</span>
    <span class="drop-length">
      Dropped:
      <ButtonGroup label="How long a dropped task is">
        <Button pressed={view.dropLength === "day"} onclick={() => setView({ dropLength: "day" })}>
          One day
        </Button>
        <Button
          pressed={view.dropLength === "start"}
          onclick={() => setView({ dropLength: "start" })}
        >
          Start only
        </Button>
      </ButtonGroup>
    </span>
  </footer>
</aside>

<style>
  .not-planned {
    width: 290px;
    flex: none;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: calc(var(--radius-window) - 3px);
    overflow: hidden;
    font-size: var(--text-sm);
  }
  header {
    padding: var(--space-2) var(--space-3);
    min-height: 46px;
    border-bottom: 1px solid var(--grid-line);
    background: var(--gloss), color-mix(in srgb, var(--surface-content) 92%, var(--accent));
  }
  h2 {
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--text-on-glass);
  }
  header p {
    margin: 2px 0 0;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .scroll {
    flex: 1;
    overflow-y: auto;
    padding: var(--space-1) 0 var(--space-2);
  }
  .calm {
    margin: var(--space-4) var(--space-3);
    color: var(--text-muted);
    text-align: center;
  }
  .proj {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-2) var(--space-3) var(--space-1);
    font: inherit;
    font-weight: 700;
    color: var(--text-ink);
    text-align: left;
    background: none;
    border: none;
    cursor: pointer;
  }
  .proj:focus-visible {
    outline-offset: -2px;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .count {
    font-weight: 400;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .chev {
    width: 12px;
    color: var(--text-muted);
    transition: transform var(--dur-fast) var(--ease);
  }
  .chev.closed {
    transform: rotate(-90deg);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .card {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    margin: 3px var(--space-2) 3px var(--space-3);
    padding: 6px var(--space-2) 6px 10px;
    line-height: 1.3;
    background: var(--surface-content);
    border: 1px solid color-mix(in srgb, var(--c) 30%, transparent);
    border-left: 3px solid var(--c);
    border-radius: 6px;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .edited {
    display: block;
    margin-top: 2px;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .chip {
    flex: none;
    padding: 1px 6px;
    font-size: 10px;
    color: var(--text-muted);
    white-space: nowrap;
    background: var(--grid-line);
    border-radius: var(--radius-pill);
  }
  .hidden-done {
    margin: 2px 0 0;
    padding-left: 36px;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .card[draggable="true"] {
    cursor: grab;
  }
  .card.lifted {
    opacity: 0.5;
  }
  footer {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
    font-size: var(--text-xs);
    color: var(--text-muted);
    border-top: 1px solid var(--grid-line);
  }
  .drop-length {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .drop-length :global(button) {
    padding: 2px 10px;
    font-size: var(--text-xs);
  }
</style>
