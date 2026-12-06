<!-- Project list on the left of the calendar (step 05).
     Collapse/expand, reorder (drag, or Alt+↑/↓ on a project), tinted when expanded.
     Order, collapsed state and pinned colors are saved (lib/state/sidebar.svelte.ts).
     Rows are --row-height tall so the calendar lanes (step 06) line up with them. -->
<script lang="ts">
  import { tick } from "svelte";
  import type { Project, Task } from "../../api/types";
  import { groupByProject } from "../../domain/group";
  import { isResting, orderProjects, pinColor } from "../../domain/sidebar";
  import {
    ensurePins,
    isCollapsed,
    moveProject,
    setAllCollapsed,
    sidebar,
    toggleCollapsed,
  } from "../../state/sidebar.svelte";
  import { rowTasks } from "../../domain/notplanned";
  import { view } from "../../state/view.svelte";
  import Swatch from "../../ui/Swatch.svelte";
  import DatesButton from "../dates/DatesButton.svelte";
  import TaskTimer from "../timers/TaskTimer.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  const keys = $derived(projects.map((p) => p.key));
  const byKey = $derived(new Map(projects.map((p) => [p.key, p])));
  const tasksByProject = $derived(groupByProject(tasks));
  const order = $derived(orderProjects(keys, sidebar.order));
  const orphans = $derived(tasksByProject.get(null) ?? []);
  const allCollapsed = $derived(order.length > 0 && order.every((k) => isCollapsed(k)));

  // New projects get their hue pinned the first time they are seen.
  $effect(() => ensurePins(keys));

  let listEl: HTMLUListElement | undefined = $state();
  let announcement = $state("");
  let dragKey: string | null = $state(null);
  let dropAt: { key: string; after: boolean } | null = $state(null);

  function move(key: string, toIndex: number): void {
    moveProject(order, key, toIndex);
    const now = orderProjects(keys, sidebar.order).indexOf(key);
    const title = byKey.get(key)?.title ?? key;
    announcement = `${title} moved to position ${now + 1} of ${order.length}`;
  }

  async function onKeydown(ev: KeyboardEvent, key: string, index: number): Promise<void> {
    if (!ev.altKey || (ev.key !== "ArrowUp" && ev.key !== "ArrowDown")) return;
    ev.preventDefault();
    move(key, ev.key === "ArrowUp" ? index - 1 : index + 1);
    // Moving re-inserts the row; keep focus on it so the next Alt+↑/↓ still works.
    await tick();
    listEl?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
  }

  function onDragStart(ev: DragEvent, key: string): void {
    dragKey = key;
    ev.dataTransfer?.setData("text/plain", key);
    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = "move";
  }

  function onDragOver(ev: DragEvent, key: string): void {
    if (dragKey === null) return;
    ev.preventDefault();
    const box = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    dropAt = { key, after: ev.clientY > box.top + box.height / 2 };
  }

  function onDrop(ev: DragEvent): void {
    ev.preventDefault();
    if (dragKey !== null && dropAt !== null && dropAt.key !== dragKey) {
      const rest = order.filter((k) => k !== dragKey);
      const target = rest.indexOf(dropAt.key) + (dropAt.after ? 1 : 0);
      move(dragKey, target);
    }
    onDragEnd();
  }

  function onDragEnd(): void {
    dragKey = null;
    dropAt = null;
  }

  const mark = (t: Task): string =>
    t.status === "done" ? "✓" : t.status === "in-progress" ? "▸" : "";
</script>

<nav class="sidebar" aria-label="Projects">
  <div class="head">
    <span class="label">Projects</span>
    <button
      class="link"
      type="button"
      onclick={() => setAllCollapsed(order, !allCollapsed)}
      disabled={order.length === 0}
    >
      {allCollapsed ? "Expand all" : "Collapse all"}
    </button>
  </div>

  <ul class="projects" bind:this={listEl}>
    {#each order as key, index (key)}
      {@const project = byKey.get(key)}
      {@const list = tasksByProject.get(key) ?? []}
      {@const resting = isResting(list)}
      {@const open = !isCollapsed(key)}
      {@const openCount = list.filter((t) => t.status !== "done").length}
      {@const color = pinColor(sidebar.pins.projects[key], resting)}
      {#if project}
        <li
          class="project"
          class:open
          class:resting
          class:dragging={dragKey === key}
          class:drop-before={dropAt?.key === key && !dropAt.after && dragKey !== key}
          class:drop-after={dropAt?.key === key && dropAt.after && dragKey !== key}
          style:--c={color}
          ondragover={(ev) => onDragOver(ev, key)}
          ondrop={onDrop}
        >
          <div
            class="row project-row"
            role="presentation"
            draggable="true"
            ondragstart={(ev) => onDragStart(ev, key)}
            ondragend={onDragEnd}
          >
            <button
              type="button"
              class="toggle"
              data-key={key}
              aria-expanded={open}
              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
              title={resting
                ? `${project.title} · resting (no open tasks)`
                : `${project.title} · Alt+↑/↓ to move`}
              onclick={() => toggleCollapsed(key)}
              onkeydown={(ev) => onKeydown(ev, key, index)}
            >
              <span class="chev" aria-hidden="true">▾</span>
              <Swatch {color} />
              <span class="name">{project.title}</span>
            </button>
            <TaskTimer project={key} title={project.title} />
            <span class="count" title="{openCount} open · {list.length} total">{openCount}</span>
            <span class="grip" aria-hidden="true" title="Drag to reorder"></span>
          </div>
          {#if open}
            <ul class="tasks">
              {#each rowTasks(list, view.notPlanned) as task (task.id)}
                <li class="row task" class:done={task.status === "done"} title={task.title}>
                  <span class="mark" aria-hidden="true">{mark(task)}</span>
                  <span class="name">{task.title}</span>
                  <DatesButton {task} />
                  <TaskTimer taskId={task.id} title={task.title} />
                </li>
              {/each}
            </ul>
          {/if}
        </li>
      {/if}
    {/each}
    {#if orphans.length > 0}
      <li class="project resting orphans" style:--c="var(--project-rest)">
        <div class="row project-row">
          <span class="toggle static">
            <Swatch color="var(--project-rest)" /><span class="name">No project</span>
          </span>
          <span class="count">{orphans.length}</span>
        </div>
      </li>
    {/if}
  </ul>

  <p class="sr-only" aria-live="polite">{announcement}</p>
</nav>

<style>
  .sidebar {
    width: var(--sidebar-width);
    flex: none;
    font-size: var(--text-sm);
  }
  .head {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 46px;
    padding: 0 var(--space-3);
    border-bottom: 1px solid var(--grid-line);
    background: var(--gloss), color-mix(in srgb, var(--surface-content) 92%, var(--accent));
  }
  .label {
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.3px;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .link {
    font: inherit;
    font-size: var(--text-xs);
    color: var(--accent);
    background: none;
    border: none;
    padding: 2px 4px;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  .link:disabled {
    color: var(--text-muted);
    cursor: default;
    text-decoration: none;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .project + .project {
    border-top: 1px solid var(--grid-line);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--row-height);
    padding: 0 var(--space-2) 0 var(--space-3);
    white-space: nowrap;
  }
  /* expanded project: low-alpha tint of its color across its rows */
  .project.open {
    background: color-mix(in srgb, var(--c) var(--tint-alpha), var(--surface-content));
    box-shadow: inset 3px 0 0 var(--c);
  }
  .project-row {
    cursor: grab;
  }
  .dragging {
    opacity: 0.5;
  }
  .drop-before {
    box-shadow: inset 0 2px 0 var(--accent);
  }
  .drop-after {
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    font: inherit;
    font-weight: 600;
    color: var(--text-ink);
    text-align: left;
    background: none;
    border: none;
    cursor: pointer;
  }
  .toggle:focus-visible {
    outline-offset: -2px;
  }
  .toggle.static {
    cursor: default;
  }
  .resting .toggle .name {
    color: var(--text-muted);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chev {
    width: 14px;
    text-align: center;
    color: var(--text-muted);
    transition: transform var(--dur-fast) var(--ease);
  }
  .project:not(.open) .chev {
    transform: rotate(-90deg);
  }
  .count {
    font-size: var(--text-xs);
    color: var(--text-muted);
    min-width: 2ch;
    text-align: right;
  }
  .grip {
    width: 8px;
    height: 14px;
    opacity: 0;
    background: radial-gradient(circle, var(--text-muted) 1px, transparent 1.5px) 0 0 / 4px 4px;
    transition: opacity var(--dur-fast) var(--ease);
  }
  .project-row:hover .grip,
  .project-row:focus-within .grip {
    opacity: 0.8;
  }
  .task {
    padding-left: 36px;
    color: var(--text-ink);
  }
  .task.done {
    color: var(--text-muted);
  }
  .mark {
    width: 10px;
    flex: none;
    font-size: var(--text-xs);
    color: color-mix(in srgb, var(--c) 75%, black);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
