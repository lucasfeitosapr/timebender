<!-- Month view (step 06): one lane per sidebar row, multi-day bars grouped by project.
     Rows mirror the sidebar exactly (same order, collapsed state, --row-height and
     borders), so both sit side by side in one scroll area and line up.
     PDA rules (docs/VISION.md): start-only bars fade out, end-only bars fade in, work past
     its horizon continues as a soft tail. No "overdue" anywhere. -->
<script lang="ts">
  import type { Project, Task } from "../../api/types";
  import { layoutTask, type TaskLayout } from "../../domain/bars";
  import { rangeDays, toDay } from "../../domain/dates";
  import {
    drawnRange,
    nearDrawnEdge,
    nearEnd,
    periodWords,
    SCREENS,
    visibleDays,
    zoomWindow,
  } from "../../domain/zoom";
  import { tick, untrack } from "svelte";
  import { groupByProject } from "../../domain/group";
  import { isResting, orderProjects, pinColor } from "../../domain/sidebar";
  import { calendar, calendarLabel } from "../../state/calendar.svelte";
  import { dates, openDates, setTaskDates, TASK_MIME } from "../../state/dates.svelte";
  import { dayDelta, dragDates, keyStep, type DragMode } from "../../domain/resize";
  import { colAt, dropDates, labelCarry, labelWidth } from "../../domain/drop";
  import { describeDates } from "../../domain/dateedit";
  import { editMarks, rowTasks } from "../../domain/notplanned";
  import { isCollapsed, sidebar } from "../../state/sidebar.svelte";
  import { view } from "../../state/view.svelte";
  import { serverNow, timers } from "../../state/timers.svelte";
  import { runningTaskIds } from "../../domain/attach";
  import { loadWorked, worked } from "../../state/worked.svelte";
  import { cellFill, workedCells, workedSummary, type WorkedCell } from "../../domain/worked";
  import { formatDuration } from "../../domain/timers";
  import {
    blockLabel,
    dayFraction,
    hourTicks,
    isHourly,
    workedBlocks,
    type WorkedBlock,
  } from "../../domain/hours";
  import ProjectBar from "../../ui/ProjectBar.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  // --- step 06c: Week and 2 weeks scroll sideways (Lucas, 6 dec) ---
  // They draw SCREENS screens of days, one screen = the visible width, and re-centre near an
  // edge, so scrolling never runs out. The scroll area is the parent `.layout` (App): it
  // scrolls the rows too, so the day header and the project list stay sticky.
  const visible = $derived(visibleDays(view.calendarZoom));
  let drawnFirst: number | null = $state(null);
  const shown = $derived.by(() => {
    if (visible === null) return zoomWindow(view.calendarZoom, calendar.anchor);
    const first =
      drawnFirst ?? drawnRange(zoomWindow(view.calendarZoom, calendar.anchor).first, visible).first;
    return { first, last: first + SCREENS * visible - 1 };
  });
  const days = $derived(rangeDays(shown.first, shown.last));
  let section: HTMLElement | undefined = $state();
  /** Pixels per day while scrolling sideways; 0 for a month (it fits the screen). */
  let col = $state(0);
  /** Where to scroll once the days are drawn: a (fractional) day at the screen's left. */
  let pending: { day: number; smooth: boolean } | null = $state(null);

  $effect(() => {
    const sec = section;
    const scroller = sec?.parentElement;
    const v = visible;
    if (!sec || !scroller || v === null) {
      col = 0;
      return;
    }
    const measure = (): void => {
      const list = sec.previousElementSibling as HTMLElement | null; // the project list
      const next = Math.max(0, (scroller.clientWidth - (list?.offsetWidth ?? 0)) / v);
      if (next === col) return;
      // The width changed (a panel opened, the window was resized): keep the same day at
      // the screen's left, unless a scroll is already on its way.
      const was = untrack(() => col);
      const first = untrack(() => drawnFirst);
      if (was > 0 && first !== null && untrack(() => pending) === null) {
        pending = { day: first + scroller.scrollLeft / was, smooth: false };
      }
      col = next;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(scroller);
    return () => ro.disconnect();
  });

  // ‹ › Today and a new zoom: scroll to the anchor's window (smoothly when it is drawn).
  $effect(() => {
    void calendar.jump;
    const v = visible;
    const zoom = view.calendarZoom;
    const anchor = calendar.anchor;
    untrack(() => {
      if (v === null) {
        drawnFirst = null;
        calendar.visibleFirst = null;
        section?.parentElement?.scrollTo({ left: 0 });
        return;
      }
      const target = zoomWindow(zoom, anchor).first;
      const drawn =
        drawnFirst === null ? null : { first: drawnFirst, last: drawnFirst + SCREENS * v - 1 };
      if (drawn && !nearDrawnEdge(target, v, drawn)) {
        pending = { day: target, smooth: true };
      } else {
        drawnFirst = drawnRange(target, v).first;
        pending = { day: target, smooth: false };
      }
      calendar.visibleFirst = target;
    });
  });

  $effect(() => {
    const p = pending;
    const c = col;
    const first = shown.first;
    const scroller = section?.parentElement;
    if (!p || c <= 0 || !scroller || visible === null) return;
    // After the new days and width are on the page, or the browser clamps the scroll.
    void tick().then(() => {
      if (pending !== p) return; // a newer one came in
      scroller.scrollTo({ left: (p.day - first) * c, behavior: p.smooth ? "smooth" : "instant" });
      pending = null;
    });
  });

  // While scrolling: say what is on screen; near an edge, draw more around it.
  $effect(() => {
    const scroller = section?.parentElement;
    const v = visible;
    if (!scroller || v === null) return;
    const onScroll = (): void => {
      if (col <= 0 || drawnFirst === null) return;
      const at = drawnFirst + scroller.scrollLeft / col;
      const first = Math.round(at);
      calendar.visibleFirst = first;
      if (pending) return;
      const drawn = { first: drawnFirst, last: drawnFirst + SCREENS * v - 1 };
      if (nearDrawnEdge(first, v, drawn)) {
        drawnFirst = drawnRange(first, v).first;
        pending = { day: at, smooth: false };
      }
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  });
  const span = $derived({ first: days[0]?.day ?? 0, last: days.at(-1)?.day ?? 0 });
  const today = $derived(toDay(calendar.today) ?? 0);
  const todayCol = $derived(today >= span.first && today <= span.last ? today - span.first : -1);

  const keys = $derived(projects.map((p) => p.key));
  const order = $derived(orderProjects(keys, sidebar.order));
  const tasksByProject = $derived(groupByProject(tasks));
  // Step 06: a bar being dragged or moved with the keys is drawn at its new dates.
  let preview: { taskId: string; start: string | null; end: string | null } | null = $state(null);
  const shownTask = (t: Task): Task =>
    preview && preview.taskId === t.id ? { ...t, start: preview.start, end: preview.end } : t;
  const layouts = $derived(
    new Map(tasks.map((t) => [t.id, layoutTask(shownTask(t), span, today)] as const)),
  );
  // Step 06b (item 35): the days with logged time, under each bar; display only.
  $effect(() => {
    void timers.version;
    const first = days[0]?.iso;
    const last = days.at(-1)?.iso;
    if (first && last) void loadWorked(first, last);
  });
  // `timers.now` ticks, so a running timer's piece grows.
  const cellsByTask = $derived.by(() => {
    void timers.now;
    return workedCells(worked.entries, serverNow(), span);
  });
  const NO_CELLS: WorkedCell[] = [];
  const cellsOf = (t: Task): WorkedCell[] => cellsByTask.get(t.id) ?? NO_CELLS;
  const cellTitle = (c: WorkedCell): string =>
    `${short(days[c.col]?.iso ?? null)}: worked ${formatDuration(c.seconds)}${c.running ? ", running" : ""}`;

  // Step 06d (Lucas picked "inside the task rows"): Week and Day show hours inside each day;
  // timer entries become blocks at their real hours, the running one growing; the today
  // line sits at the current time.
  const hourly = $derived(isHourly(view.calendarZoom));
  const ticks = $derived(hourTicks(view.calendarZoom));
  const blocksByTask = $derived.by(() => {
    void timers.now;
    return hourly ? workedBlocks(worked.entries, serverNow(), span) : new Map();
  });
  const NO_BLOCKS: WorkedBlock[] = [];
  const blocksOf = (t: Task): WorkedBlock[] => blocksByTask.get(t.id) ?? NO_BLOCKS;
  // T18 b: a bar whose task has a timer running gets the running ring (display only).
  const runningIds = $derived(runningTaskIds(timers.day?.running ?? []));
  const nowCol = $derived.by(() => {
    void timers.now;
    return hourly ? todayCol + dayFraction(serverNow()) : todayCol + 0.5;
  });

  const anyDated = $derived(tasks.some((t) => t.start !== null || t.end !== null));

  // step 06c: what is shown ("December 2026", "30 Nov – 6 Dec 2026")
  const monthName = $derived(calendarLabel());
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

  // --- step 05: a name longer than its bar carries on past it and fades (Lucas, 6 dec) ---
  let bodyWidth = $state(0);
  // The name's real width (canvas measureText with the label's font), plus its padding;
  // the rough estimate until fonts are ready.
  let labelFont = $state("");
  let measureCtx: CanvasRenderingContext2D | null = null;
  $effect(() => {
    void document.fonts.ready.then(() => {
      const root = getComputedStyle(document.documentElement);
      const size = root.getPropertyValue("--text-xs").trim() || "12px";
      labelFont = `600 ${size} ${getComputedStyle(document.body).fontFamily}`;
    });
  });
  function nameWidth(title: string): number {
    if (!labelFont) return labelWidth(title);
    measureCtx ??= document.createElement("canvas").getContext("2d");
    if (!measureCtx) return labelWidth(title);
    measureCtx.font = labelFont;
    // the bar's padding (8 each side) and the icon's gap, so "fits inside" means no "..."
    return Math.ceil(measureCtx.measureText(title).width) + 22;
  }
  // The name doesn't fit in its bar: how far it may carry on past it, else null.
  const overflow = (t: Task, lay: TaskLayout): { box: number; cut: boolean } | null => {
    if (!lay.bar) return null;
    const label = nameWidth(icon(t) + t.title);
    const c = labelCarry(lay.bar.from, lay.bar.to, days.length, bodyWidth, label);
    return c ? { box: c.box, cut: c.box < label } : null;
  };
  // Lucas, 6 dec: only a start-only bar (no end yet) lets its name carry on past it. A bar
  // with an end keeps a closed ending: its name fades inside the bar.
  const carryOf = (t: Task, lay: TaskLayout): { box: number; cut: boolean } | null =>
    lay.bar?.shape === "open-end" ? overflow(t, lay) : null;
  const fadesInside = (t: Task, lay: TaskLayout): boolean =>
    lay.bar !== null && lay.bar.shape !== "open-end" && overflow(t, lay) !== null;
  const icon = (t: Task): string =>
    t.status === "done" ? "✓ " : t.status === "in-progress" ? "▸ " : "";

  // --- step 06: drag a bar's start, its end, or the whole bar (item 34) ---
  // A press turns into a drag after 4 px; a press without a drag stays a click (the editor).
  let press: { task: Task; mode: DragMode; x0: number; moved: boolean } | null = $state(null);
  let swallowClick = false;
  function edgeMode(ev: PointerEvent): DragMode {
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ev.clientX - r.left;
    const edge = Math.min(8, r.width / 4);
    return x <= edge ? "start" : x >= r.width - edge ? "end" : "move";
  }
  function setPreview(t: Task, next: { start: string | null; end: string | null } | null): void {
    preview =
      next && (next.start !== t.start || next.end !== t.end) ? { taskId: t.id, ...next } : null;
  }
  function onBarDown(ev: PointerEvent, t: Task): void {
    swallowClick = false;
    if (ev.button !== 0) return;
    press = { task: t, mode: edgeMode(ev), x0: ev.clientX, moved: false };
  }
  function onPointerMove(ev: PointerEvent): void {
    if (!press) return;
    const dx = ev.clientX - press.x0;
    if (!press.moved && Math.abs(dx) < 4) return;
    press.moved = true;
    const delta = dayDelta(dx, bodyWidth / Math.max(1, days.length));
    setPreview(press.task, dragDates(press.task, today, press.mode, delta));
  }
  function onPointerUp(): void {
    const p = press;
    press = null;
    if (!p?.moved) return;
    // The click that follows a drag is not "open the editor". If the drag ended off the bar
    // no click comes, so the flag goes once this input event is over.
    swallowClick = true;
    setTimeout(() => (swallowClick = false), 0);
    const next = preview;
    preview = null;
    if (next) void setTaskDates(p.task, next.start, next.end);
  }
  function onPointerCancel(): void {
    press = null;
    preview = null;
  }
  function onBarClick(t: Task): void {
    if (swallowClick) {
      swallowClick = false;
      return;
    }
    openDates(t);
  }
  // The keyboard way (WCAG 2.5.7): arrows change the drawn bar, Enter saves, Escape cancels.
  function onBarKey(ev: KeyboardEvent, t: Task): void {
    const mine = preview?.taskId === t.id ? preview : null;
    if (mine && (ev.key === "Escape" || ev.key === "Enter")) {
      ev.preventDefault();
      preview = null;
      if (ev.key === "Enter") void setTaskDates(t, mine.start, mine.end);
      return;
    }
    const step = keyStep(ev.key, ev.shiftKey, ev.ctrlKey);
    if (!step) return;
    ev.preventDefault();
    const base = mine ? { start: mine.start, end: mine.end } : t;
    const next = dragDates(base, today, step.mode, step.delta);
    if (next) setPreview(t, next);
  }
  function onBarBlur(t: Task): void {
    if (!press && preview?.taskId === t.id) preview = null; // left without Enter: nothing saved
  }
  const KEY_HELP = "Arrows move it, Shift+arrows its end, Ctrl+arrows its start, Enter saves.";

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
    void setTaskDates(task, d.start, d.end);
  }
  const dropHint = $derived.by(() => {
    const day = dropCol === null ? undefined : days[dropCol];
    if (!day) return "";
    const d = dropDates(day.iso, view.dropLength);
    return describeDates(d.start, d.end);
  });
</script>

<svelte:window
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointercancel={onPointerCancel}
/>

<section
  bind:this={section}
  class="calendar"
  class:scrolls={visible !== null}
  style:width={visible !== null && col > 0 ? `${days.length * col}px` : null}
  class:dragging-bar={press?.moved}
  aria-label="Calendar, {monthName}"
  style:--days={days.length}
  class:hourly
  style:--hour-parts={24 / ticks.every}
>
  <div class="head" aria-hidden="true">
    {#each days as d (d.day)}
      <div class="day" class:hourly class:weekend={d.weekend} class:today={d.day === today}>
        {#if hourly}
          <!-- step 06d: the day on one line, its hours under it -->
          <span class="date-line"><span>{weekday(d.weekday)}</span> <b>{d.date}</b></span>
          <span class="ticks">
            {#each ticks.labels as h (h)}<i style:left="{(h / 24) * 100}%">{h}</i>{/each}
          </span>
        {:else}
          <span>{weekday(d.weekday)}</span><b>{d.date}</b>
        {/if}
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
        <span class="drop-hint" class:flip={nearEnd(dropCol, days.length)}>{dropHint}</span>
      </div>
    {/if}
    {#if todayCol >= 0}
      <div class="today-line" style:left="{(nowCol / days.length) * 100}%"></div>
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
                <!-- step 06b: the days with logged time, under the bar (the bar's label says it) -->
                {#if hourly}
                  <!-- step 06d: Week / Day: each timer entry at its real hours -->
                  {#each blocksOf(t) as b (b.start)}
                    <span
                      class="block"
                      class:running={b.running}
                      style:left="{(b.from / days.length) * 100}%"
                      style:width="max(2px, {((b.to - b.from) / days.length) * 100}%)"
                      title={blockLabel(b)}
                      aria-hidden="true"
                    ></span>
                  {/each}
                {:else}
                  {#each cellsOf(t) as c (c.col)}
                    <span
                      class="worked"
                      class:running={c.running}
                      style:left="calc({(c.col / days.length) * 100}% + 1px)"
                      style:--fill={cellFill(c.seconds)}
                      title={cellTitle(c)}
                      aria-hidden="true"
                    ></span>
                  {/each}
                {/if}
                {#if lay?.bar}
                  {@const carry = carryOf(t, lay)}
                  {#if carry}
                    <!-- step 05: the name starts in the bar, carries on past it, fades -->
                    <span
                      class="carry-label"
                      class:cut={carry.cut}
                      style="left: calc({(lay.bar.from / days.length) * 100}% + {lay.bar.clipStart
                        ? 0
                        : 3}px); width: {carry.box}px;"
                      aria-hidden="true"
                    >
                      {icon(t)}{t.title}
                    </span>
                  {/if}
                  {@const moving = preview?.taskId === t.id}
                  <!-- step 04: a bar is a button that opens the date editor (click path);
                       step 06: drag its ends or its body, or use the arrow keys on it -->
                  <button
                    type="button"
                    class="slot {lay.bar.shape}"
                    class:carry={carry !== null}
                    class:moving
                    style={place(lay.bar.from, lay.bar.to, lay.bar.clipStart, lay.bar.clipEnd)}
                    aria-label="{describe(shownTask(t), lay)}{workedSummary(
                      cellsOf(t),
                      periodWords(view.calendarZoom),
                    )
                      ? `, ${workedSummary(cellsOf(t), periodWords(view.calendarZoom))}`
                      : ''}{runningIds.has(t.id) && !cellsOf(t).some((c) => c.running)
                      ? ', a timer running'
                      : ''}. Click to change dates. {KEY_HELP}"
                    title="{describe(
                      t,
                      lay,
                    )} · click to change dates, drag to move, drag an end to stretch"
                    onclick={() => onBarClick(t)}
                    onpointerdown={(ev) => onBarDown(ev, t)}
                    onkeydown={(ev) => onBarKey(ev, t)}
                    onblur={() => onBarBlur(t)}
                  >
                    <ProjectBar
                      {color}
                      label={carry ? "" : t.title}
                      state={carry ? "idle" : barState(t)}
                      fade={fadesInside(t, lay)}
                      running={runningIds.has(t.id)}
                    />
                    <span class="grip start" aria-hidden="true"></span>
                    <span class="grip end" aria-hidden="true"></span>
                  </button>
                  {#if moving}
                    <span
                      class="move-hint"
                      style={!nearEnd(lay.bar.to, days.length)
                        ? `left: calc(${((lay.bar.to + 1) / days.length) * 100}% + 4px);`
                        : `right: calc(${((days.length - lay.bar.from) / days.length) * 100}% + 4px);`}
                      role="status"
                    >
                      {describeDates(preview?.start ?? null, preview?.end ?? null)}
                      {#if !press}<span class="keys">· Enter saves · Esc cancels</span>{/if}
                    </span>
                  {/if}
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
  /* step 06c: Week / 2 weeks are wider than the screen; the scroll area moves sideways */
  .calendar.scrolls {
    flex: none;
  }
  .head {
    position: sticky;
    top: 0;
    z-index: 3;
    display: grid;
    grid-template-columns: repeat(var(--days), minmax(0, 1fr));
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
  /* step 06d: Week / Day, the hour ruler. Same 46 px as the sidebar's head, so rows line up. */
  .day.hourly {
    position: relative;
    justify-content: flex-start;
    padding-top: 5px;
    border-left: 1px solid var(--grid-line);
  }
  .date-line {
    display: flex;
    align-items: baseline;
    gap: 4px;
  }
  .ticks {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 3px;
    height: 13px;
  }
  .ticks i {
    position: absolute;
    padding-left: 3px;
    font-size: 10px;
    font-style: normal;
    line-height: 13px;
    color: color-mix(in srgb, var(--text-muted) 80%, transparent);
    border-left: 1px solid var(--grid-line);
  }
  /* faint hour lines across the rows, under the day lines */
  .calendar.hourly .lane {
    background-image:
      linear-gradient(90deg, transparent calc(100% - 1px), var(--grid-line) 0),
      linear-gradient(
        90deg,
        transparent calc(100% - 1px),
        color-mix(in srgb, var(--grid-line) 45%, transparent) 0
      );
    background-size:
      calc(100% / var(--days)) 100%,
      calc(100% / var(--days) / var(--hour-parts)) 100%;
  }
  /* a timer entry at its real hours, under the bar; the running one glows and grows */
  .block {
    position: absolute;
    top: 27px;
    z-index: 2;
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--c) 75%, var(--text-ink));
  }
  .block.running {
    background: var(--today);
    box-shadow: 0 0 4px color-mix(in srgb, var(--today) 70%, transparent);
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
  /* step 06: the body moves the bar, the ends stretch it */
  .slot {
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .grip {
    position: absolute;
    top: 0;
    bottom: 0;
    width: min(8px, 25%);
    cursor: ew-resize;
  }
  .grip.start {
    left: 0;
  }
  .grip.end {
    right: 0;
  }
  .dragging-bar,
  .dragging-bar .slot {
    cursor: grabbing;
    user-select: none;
  }
  .slot.moving {
    z-index: 4;
    filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.25));
  }
  .move-hint {
    position: absolute;
    top: 50%;
    z-index: 5;
    padding: 1px 8px;
    font-size: var(--text-xs);
    font-weight: 600;
    white-space: nowrap;
    color: #fff;
    background: var(--accent);
    border-radius: var(--radius-pill);
    pointer-events: none;
    transform: translateY(-50%);
  }
  .move-hint .keys {
    font-weight: 400;
    opacity: 0.9;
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
  /* step 05, a start-only bar shorter than its name (Lucas, 6 dec: a fade, not "..."): the
     bar is its color only (it already fades out); the name carries on past it */
  .slot.carry {
    overflow: hidden;
  }
  .slot.carry :global(.bar) {
    padding: 0;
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
  /* step 06b: logged time under the bar. A worked day is a faint track across its column
     (worked days in a row join into one strip); inside it a darker fill grows with the
     hours (full at FULL_DAY_SECONDS). A running timer's day glows. */
  .worked {
    --strong: color-mix(in srgb, var(--c) 75%, var(--text-ink));
    position: absolute;
    top: 27px;
    z-index: 2;
    width: calc(100% / var(--days) - 2px);
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(
      90deg,
      var(--strong) 0 max(2px, calc(var(--fill) * 100%)),
      color-mix(in srgb, var(--c) 30%, transparent) 0
    );
  }
  .worked.running {
    --strong: var(--today);
    box-shadow: 0 0 4px color-mix(in srgb, var(--today) 70%, transparent);
  }
  /* step 05: the name starts in the bar and carries on into the lane's free space; a halo
     keeps it readable on the bar and off it. When it is cut, its last stretch fades. */
  .carry-label {
    position: absolute;
    top: 50%;
    z-index: 3;
    transform: translateY(-50%);
    padding-left: var(--space-2);
    box-sizing: border-box;
    overflow: hidden;
    white-space: nowrap;
    font-size: var(--text-xs);
    font-weight: 600;
    color: color-mix(in srgb, var(--c) 55%, var(--text-ink));
    text-shadow:
      0 0 2px var(--surface-content),
      0 0 4px var(--surface-content);
    pointer-events: none;
  }
  .carry-label.cut {
    mask-image: linear-gradient(90deg, #000 calc(100% - 36px), transparent);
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
