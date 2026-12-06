<!-- Month view (step 06): one lane per sidebar row, multi-day bars grouped by project.
     Rows mirror the sidebar exactly (same order, collapsed state, --row-height and
     borders), so both sit side by side in one scroll area and line up.
     PDA rules (docs/VISION.md): start-only bars fade out, end-only bars fade in, work past
     its horizon continues as a soft tail. No "overdue" anywhere. -->
<script lang="ts">
  import type { Project, Task } from "../../api/types";
  import { layoutTask, type TaskLayout } from "../../domain/bars";
  import { monthDays, toDay } from "../../domain/dates";
  import { groupByProject } from "../../domain/group";
  import { isResting, orderProjects, pinColor } from "../../domain/sidebar";
  import { calendar } from "../../state/calendar.svelte";
  import { dates, dropOnDay, openDates, TASK_MIME } from "../../state/dates.svelte";
  import { colAt, dropDates, labelSide, labelWidth } from "../../domain/drop";
  import { describeDates } from "../../domain/dateedit";
  import { editMarks, rowTasks } from "../../domain/notplanned";
  import { isCollapsed, sidebar } from "../../state/sidebar.svelte";
  import { view } from "../../state/view.svelte";
  import ProjectBar from "../../ui/ProjectBar.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  const days = $derived(monthDays(calendar.month));
  const span = $derived({ first: days[0]?.day ?? 0, last: days.at(-1)?.day ?? 0 });
  const today = $derived(toDay(calendar.today) ?? 0);
  const todayCol = $derived(today >= span.first && today <= span.last ? today - span.first : -1);

  const keys = $derived(projects.map((p) => p.key));
  const order = $derived(orderProjects(keys, sidebar.order));
  const tasksByProject = $derived(groupByProject(tasks));
  const layouts = $derived(new Map(tasks.map((t) => [t.id, layoutTask(t, span, today)] as const)));
  const anyDated = $derived(tasks.some((t) => t.start !== null || t.end !== null));

  const monthName = $derived(
    new Date(Date.UTC(calendar.month.year, calendar.month.month, 1)).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
  );
  const weekday = (n: number): string => ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][n] ?? "";
  const short = (iso: string | null): string =>
    iso
      ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        })
      : "";

  // Position in % of the lane, with a small inset so neighbouring bars breathe.
  // A side that continues past the month runs under the edge instead (no inset, no radius).
  function place(from: number, to: number, clipStart = false, clipEnd = false): string {
    const n = days.length;
    const l = clipStart ? "-12px" : "3px";
    const r = clipEnd ? "-12px" : "3px";
    return `left: calc(${(from / n) * 100}% + ${l}); width: calc(${((to - from + 1) / n) * 100}% - ${l} - ${r});`;
  }

  function describe(t: Task, lay: TaskLayout): string {
    const when =
      t.start && t.end
        ? `${short(t.start)} to ${short(t.end)}`
        : t.start
          ? `from ${short(t.start)}, no end yet`
          : `until ${short(t.end)}`;
    return `${t.title}, ${when}${lay.tail ? ", still going past its horizon" : ""}`;
  }

  const barState = (t: Task): "idle" | "active" | "done" =>
    t.status === "done" ? "done" : t.status === "in-progress" ? "active" : "idle";

  // --- step 05: names beside narrow bars (item 35) ---
  let bodyWidth = $state(0);
  const sideOf = (t: Task, lay: TaskLayout): "inside" | "after" | "before" =>
    lay.bar && lay.bar.shape !== "open-start" // an end-only bar ends right-aligned on its name
      ? labelSide(lay.bar.from, lay.bar.to, days.length, bodyWidth, labelWidth(t.title))
      : "inside";

  // --- step 05: drop a "not planned yet" card on a day ---
  let dropCol: number | null = $state(null);
  $effect(() => {
    if (dates.dragging === null) dropCol = null; // drag ended anywhere (Escape, elsewhere)
  });
  const taskById = $derived(new Map(tasks.map((t) => [t.id, t] as const)));
  const ours = (ev: DragEvent): boolean => ev.dataTransfer?.types.includes(TASK_MIME) ?? false;
  function colOf(ev: DragEvent): number | null {
    const box = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    return colAt(ev.clientX - box.left, box.width, days.length);
  }
  function onDragOver(ev: DragEvent): void {
    if (!ours(ev)) return;
    ev.preventDefault(); // allows the drop
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = "copy";
    dropCol = colOf(ev);
  }
  function onDragLeave(ev: DragEvent): void {
    const to = ev.relatedTarget as Node | null;
    if (!to || !(ev.currentTarget as HTMLElement).contains(to)) dropCol = null;
  }
  function onDrop(ev: DragEvent): void {
    if (!ours(ev)) return;
    ev.preventDefault();
    const col = colOf(ev);
    dropCol = null;
    const task = taskById.get(ev.dataTransfer?.getData(TASK_MIME) ?? "");
    const day = col === null ? undefined : days[col];
    if (!task || !day) return;
    const d = dropDates(day.iso, view.dropLength);
    void dropOnDay(task, d.start, d.end);
  }
  const dropHint = $derived.by(() => {
    const day = dropCol === null ? undefined : days[dropCol];
    if (!day) return "";
    const d = dropDates(day.iso, view.dropLength);
    return describeDates(d.start, d.end);
  });
</script>

<section class="calendar" aria-label="Calendar, {monthName}" style:--days={days.length}>
  <div class="head" aria-hidden="true">
    {#each days as d (d.day)}
      <div class="day" class:weekend={d.weekend} class:today={d.day === today}>
        <span>{weekday(d.weekday)}</span><b>{d.date}</b>
      </div>
    {/each}
  </div>

  <div
    class="body"
    class:receiving={dates.dragging !== null}
    bind:clientWidth={bodyWidth}
    ondragover={onDragOver}
    ondragleave={onDragLeave}
    ondrop={onDrop}
    role="group"
    aria-label="Days of {monthName}"
  >
    {#each days as d, i (d.day)}
      {#if d.weekend}<div class="weekend-col" style:left="{(i / days.length) * 100}%"></div>{/if}
    {/each}
    {#if dropCol !== null}
      <div class="drop-col" style:left="{(dropCol / days.length) * 100}%" aria-hidden="true">
        <span class="drop-hint" class:flip={dropCol > days.length - 6}>{dropHint}</span>
      </div>
    {/if}
    {#if todayCol >= 0}
      <div class="today-line" style:left="{((todayCol + 0.5) / days.length) * 100}%"></div>
    {/if}

    <ul class="projects">
      {#each order as key (key)}
        {@const list = tasksByProject.get(key) ?? []}
        {@const resting = isResting(list)}
        {@const open = !isCollapsed(key)}
        {@const color = pinColor(sidebar.pins.projects[key], resting)}
        <li class="project" class:open style:--c={color}>
          <div class="lane project-lane">
            {#if !open}
              {#each list as t, i (t.id)}
                {@const bar = layouts.get(t.id)?.bar}
                {#if bar}
                  <span
                    class="ribbon"
                    class:done={t.status === "done"}
                    style="{place(bar.from, bar.to, bar.clipStart, bar.clipEnd)} top: {7 +
                      (i % 3) * 7}px;"
                  ></span>
                {/if}
              {/each}
            {/if}
            {#if view.lastEdited && (!open || view.notPlanned)}
              <!-- undated tasks have no row here: their last-edited days, summed -->
              {#each editMarks(list, span) as m (m.col)}
                <span
                  class="mark-count"
                  style:left="{((m.col + 0.5) / days.length) * 100}%"
                  title="{m.count} not-planned task{m.count > 1
                    ? 's'
                    : ''} last edited this day (not a plan)"
                >
                  {m.count}
                </span>
              {/each}
            {/if}
          </div>
          {#if open}
            {#each rowTasks(list, view.notPlanned) as t (t.id)}
              {@const lay = layouts.get(t.id)}
              {@const mark = view.lastEdited ? editMarks([t], span)[0] : undefined}
              <div class="lane">
                {#if mark}
                  <span
                    class="mark"
                    style:left="{((mark.col + 0.5) / days.length) * 100}%"
                    title="Last edited {short(t.updated)} (not a plan)"
                  ></span>
                {/if}
                {#if lay?.tail}
                  <span class="tail" style={place(lay.tail.from, lay.tail.to)} aria-hidden="true"
                  ></span>
                {/if}
                {#if lay?.bar}
                  {@const side = sideOf(t, lay)}
                  {#if side !== "inside"}
                    <!-- step 05: the name beside a bar too narrow to hold it -->
                    <span
                      class="side-label {side}"
                      style={side === "after"
                        ? `left: calc(${((lay.bar.to + 1) / days.length) * 100}% + 2px);`
                        : `right: calc(${((days.length - lay.bar.from) / days.length) * 100}% + 2px);`}
                      aria-hidden="true"
                    >
                      {t.title}
                    </span>
                  {/if}
                  <!-- step 04: a bar is a button that opens the date editor (click path) -->
                  <button
                    type="button"
                    class="slot {lay.bar.shape}"
                    class:bare={side !== "inside"}
                    style={place(lay.bar.from, lay.bar.to, lay.bar.clipStart, lay.bar.clipEnd)}
                    aria-label="{describe(t, lay)}. Change dates"
                    title="{describe(t, lay)} · click to change dates"
                    onclick={() => openDates(t)}
                  >
                    <ProjectBar
                      {color}
                      label={side === "inside" ? t.title : ""}
                      state={barState(t)}
                    />
                  </button>
                {/if}
              </div>
            {/each}
          {/if}
        </li>
      {/each}
    </ul>

    {#if !anyDated && !view.lastEdited}
      <div class="empty">
        <p>
          <b>Nothing on the calendar yet.</b><br />No task has a <code>start</code> or
          <code>end</code>.
          {#if view.notPlanned}They wait in "not planned yet", on the right.{:else}Turn on "Not
            planned yet" to see them as a list.{/if}
        </p>
      </div>
    {/if}
  </div>
</section>

<style>
  .calendar {
    flex: 1;
    min-width: 0;
    font-size: var(--text-sm);
  }
  .head {
    position: sticky;
    top: 0;
    z-index: 3;
    display: grid;
    grid-template-columns: repeat(var(--days), 1fr);
    height: 46px;
    border-bottom: 1px solid var(--grid-line);
    background: var(--gloss), color-mix(in srgb, var(--surface-content) 92%, var(--accent));
  }
  .day {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .day b {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-ink);
  }
  .day.weekend {
    color: color-mix(in srgb, var(--text-muted) 70%, transparent);
  }
  .day.today b {
    color: #fff;
    background: var(--today);
    border-radius: var(--radius-pill);
    padding: 0 6px;
  }
  .body {
    position: relative;
    min-height: 360px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* mirrors the sidebar: border between projects, tint when expanded */
  .project + .project {
    border-top: 1px solid var(--grid-line);
  }
  .project.open {
    background: color-mix(in srgb, var(--c) var(--tint-alpha), var(--surface-content));
  }
  .lane {
    position: relative;
    height: var(--row-height);
    overflow: hidden;
    background-image: linear-gradient(90deg, transparent calc(100% - 1px), var(--grid-line) 0);
    background-size: calc(100% / var(--days)) 100%;
  }
  .weekend-col,
  .today-line {
    position: absolute;
    top: 0;
    bottom: 0;
    pointer-events: none;
    z-index: 1;
  }
  .weekend-col {
    width: calc(100% / var(--days));
    background: var(--weekend);
  }
  .today-line {
    border-left: 2px solid var(--today);
    opacity: 0.55;
  }
  .slot {
    position: absolute;
    top: 4px;
    z-index: 2;
    display: flex;
    padding: 0;
    font: inherit;
    text-align: left;
    background: none;
    border: none;
    border-radius: var(--radius-bar);
    cursor: pointer;
  }
  /* name drawn beside: the bar is only its color, and never wider than its days */
  .slot.bare {
    overflow: hidden;
  }
  .slot.bare :global(.bar) {
    padding: 0;
    justify-content: center;
  }
  .slot:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .slot :global(.bar) {
    flex: 1;
    min-width: 0;
  }
  /* start only: no horizon yet, fades out to the right */
  .slot.open-end {
    mask-image: linear-gradient(90deg, #000 55%, transparent);
  }
  /* end only: a horizon without a start, fades in from the left */
  .slot.open-start {
    mask-image: linear-gradient(90deg, transparent, #000 45%);
  }
  .slot.open-start :global(.bar) {
    justify-content: flex-end;
  }
  /* soft tail: work that continued past its horizon. Information, not an alarm. */
  .tail {
    position: absolute;
    top: 8px;
    height: calc(var(--row-height) - 16px);
    margin-left: -8px;
    padding-left: 8px;
    border-radius: 0 var(--radius-bar) var(--radius-bar) 0;
    background: repeating-linear-gradient(
      135deg,
      color-mix(in srgb, var(--c) 30%, transparent) 0 5px,
      color-mix(in srgb, var(--c) 14%, transparent) 5px 10px
    );
    border: 1px dashed color-mix(in srgb, var(--c) 55%, transparent);
    border-left: none;
    z-index: 1;
  }
  /* step 05: the name beside a narrow bar, in the lane's free space */
  .side-label {
    position: absolute;
    top: 50%;
    z-index: 2;
    transform: translateY(-50%);
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-xs);
    font-weight: 600;
    color: color-mix(in srgb, var(--c) 55%, var(--text-ink));
    pointer-events: none;
  }
  /* step 05: while a card is dragged, the day under the pointer */
  .body.receiving {
    outline: 2px dashed color-mix(in srgb, var(--accent) 45%, transparent);
    outline-offset: -2px;
  }
  .drop-col {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 3;
    width: calc(100% / var(--days));
    pointer-events: none;
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 70%, transparent);
  }
  .drop-hint {
    position: absolute;
    top: 6px;
    left: calc(100% + 4px);
    padding: 2px 8px;
    font-size: var(--text-xs);
    font-weight: 600;
    white-space: nowrap;
    color: #fff;
    background: var(--accent);
    border-radius: var(--radius-pill);
  }
  .drop-hint.flip {
    left: auto;
    right: calc(100% + 4px);
  }
  .ribbon {
    position: absolute;
    height: 5px;
    border-radius: 3px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--c) 70%, white), var(--c));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 70%, black);
  }
  .ribbon.done {
    opacity: 0.4;
  }
  /* "last edited": activity, not a plan. Hollow and quieter than any bar. */
  .mark,
  .mark-count {
    position: absolute;
    top: 50%;
    z-index: 2;
    transform: translate(-50%, -50%);
    background: var(--surface-content);
  }
  .mark {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--c) 80%, white);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 16%, transparent);
  }
  .mark-count {
    min-width: 20px;
    height: 18px;
    padding: 0 5px;
    font-size: 10.5px;
    font-weight: 700;
    line-height: 14px;
    text-align: center;
    color: color-mix(in srgb, var(--c) 70%, black);
    border: 2px solid color-mix(in srgb, var(--c) 70%, white);
    border-radius: var(--radius-pill);
  }
  .empty {
    position: absolute;
    inset: 0;
    z-index: 4;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
  .empty p {
    max-width: 420px;
    margin: 0;
    padding: var(--space-3) var(--space-4);
    text-align: center;
    line-height: 1.5;
    color: var(--text-muted);
    background: var(--surface-glass-strong);
    border: 1px solid var(--border-glass);
    border-radius: var(--radius-window);
  }
  .empty b {
    color: var(--text-ink);
  }
</style>
