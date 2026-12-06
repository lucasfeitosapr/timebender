<!-- Board (step 07): one column per normalized status, cards grouped by project in sidebar
     order, each group collapsible (saved). "Done" starts closed, as a count: kept light.
     "blocked" reads as "On hold". The board is about status, not time: every task shows. -->
<script lang="ts">
  import type { Project, Task } from "../../api/types";
  import { boardColumns, boardGroupKey } from "../../domain/board";
  import { groupByProject } from "../../domain/group";
  import { isResting, orderProjects, pinColor } from "../../domain/sidebar";
  import { runningTaskIds } from "../../domain/attach";
  import { sidebar } from "../../state/sidebar.svelte";
  import { timers } from "../../state/timers.svelte";
  import { setView, toggleBoardGroup, view } from "../../state/view.svelte";
  import Swatch from "../../ui/Swatch.svelte";
  import DatesButton from "../dates/DatesButton.svelte";
  import TaskTimer from "../timers/TaskTimer.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  // T18 b (Lucas, 6 dec): a card with a timer running gets the running look, in whatever
  // column the note's status puts it. Display only; the note is not written.
  const runningIds = $derived(runningTaskIds(timers.day?.running ?? []));

  const byKey = $derived(new Map(projects.map((p) => [p.key, p])));
  const tasksByProject = $derived(groupByProject(tasks));
  const order = $derived(
    orderProjects(
      projects.map((p) => p.key),
      sidebar.order,
    ),
  );
  const columns = $derived(boardColumns(order, tasks));

  const colorOf = (key: string | null): string =>
    key
      ? pinColor(sidebar.pins.projects[key], isResting(tasksByProject.get(key) ?? []))
      : "var(--project-rest)";

  const short = (iso: string): string =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const when = (t: Task): string =>
    t.start && t.end
      ? `${short(t.start)} → ${short(t.end)}`
      : t.start
        ? `from ${short(t.start)}`
        : t.end
          ? `until ${short(t.end)}`
          : "";
</script>

<section class="board" aria-label="Board by status">
  {#each columns as col (col.status)}
    {@const closed = col.status === "done" && !view.boardDoneOpen}
    <section class="column" class:closed aria-label="{col.label}, {col.count}">
      <header>
        {#if col.status === "done"}
          <button
            type="button"
            class="col-toggle"
            aria-expanded={!closed}
            onclick={() => setView({ boardDoneOpen: !view.boardDoneOpen })}
          >
            <span class="chev" class:shut={closed} aria-hidden="true">▾</span>
            <h2>{col.label}</h2>
            <span class="count">{col.count}</span>
          </button>
        {:else}
          <h2>{col.label}</h2>
          <span class="count">{col.count}</span>
        {/if}
      </header>

      {#if !closed}
        <div class="scroll">
          {#if col.groups.length === 0}
            <p class="calm">Nothing here.</p>
          {/if}
          {#each col.groups as g (g.key ?? "")}
            {@const gkey = boardGroupKey(col.status, g.key)}
            {@const open = !view.boardCollapsed.includes(gkey)}
            {@const color = colorOf(g.key)}
            <section class="group" style:--c={color}>
              <button
                type="button"
                class="proj"
                aria-expanded={open}
                onclick={() => toggleBoardGroup(gkey)}
              >
                <span class="chev" class:shut={!open} aria-hidden="true">▾</span>
                <Swatch {color} />
                <span class="name">
                  {g.key ? (byKey.get(g.key)?.title ?? g.key) : "No project"}
                </span>
                <span class="count">{g.tasks.length}</span>
              </button>
              {#if open}
                <ul>
                  {#each g.tasks as t (t.id)}
                    {@const live = runningIds.has(t.id)}
                    <li class="card" class:done={t.status === "done"} class:running={live}>
                      <span class="text">
                        {t.title}
                        {#if when(t)}<span class="when">{when(t)}</span>{/if}
                        {#if live}<span class="live">● timer running</span>{/if}
                      </span>
                      {#if col.status === "other" && t.status_raw}
                        <span class="chip">{t.status_raw}</span>
                      {/if}
                      <DatesButton task={t} />
                      <TaskTimer taskId={t.id} title={t.title} />
                    </li>
                  {/each}
                </ul>
              {/if}
            </section>
          {/each}
        </div>
      {/if}
    </section>
  {/each}
</section>

<style>
  .board {
    display: flex;
    gap: var(--space-2);
    align-items: stretch;
    height: calc(100vh - 170px);
    min-height: 420px;
    padding: var(--space-2);
    overflow-x: auto;
    font-size: var(--text-sm);
  }
  .column {
    flex: 1 1 0;
    min-width: 220px;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: calc(var(--radius-window) - 3px);
    overflow: hidden;
  }
  /* closed "Done": a slim column with its count, nothing to scan */
  .column.closed {
    flex: 0 0 auto;
    min-width: 0;
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 46px;
    padding: 0 var(--space-3);
    border-bottom: 1px solid var(--grid-line);
    background: var(--gloss), color-mix(in srgb, var(--surface-content) 92%, var(--accent));
  }
  .column.closed header {
    border-bottom: none;
  }
  h2 {
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--text-on-glass);
  }
  .count {
    font-weight: 400;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .col-toggle,
  .proj {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font: inherit;
    text-align: left;
    background: none;
    border: none;
    cursor: pointer;
  }
  .col-toggle {
    padding: 0;
  }
  .col-toggle:focus-visible,
  .proj:focus-visible {
    outline-offset: -2px;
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
    width: 100%;
    padding: var(--space-2) var(--space-3) var(--space-1);
    font-weight: 700;
    color: var(--text-ink);
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chev {
    width: 12px;
    color: var(--text-muted);
    transition: transform var(--dur-fast) var(--ease);
  }
  .chev.shut {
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
  .card.done {
    opacity: 0.7;
  }
  /* T18 b: a timer runs on it, whatever column the note's status puts it in. The ring is
     the running colour (today line, running worked piece); no write to the note. */
  .card.running {
    opacity: 1;
    box-shadow:
      0 0 0 2px var(--today),
      0 0 8px color-mix(in srgb, var(--today) 45%, transparent);
  }
  .live {
    display: block;
    margin-top: 2px;
    font-size: var(--text-xs);
    font-weight: 600;
    color: color-mix(in srgb, var(--today) 75%, var(--text-ink));
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .when {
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
</style>
