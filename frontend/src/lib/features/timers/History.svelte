<!-- History (milestone 2, step 06b): a week (Monday to Sunday, the default) or a month of
     time, moved back and forth, filtered by project, summed. Per-day bars for a week, then the
     entries by day (EntryRow: edit, continue, pin, delete). Reloads after any change to the
     log. Step 08: "Your data" at the bottom: CSV export (this range or everything) and the
     time log backups. Diagrams: docs/logic/history.md, docs/logic/backup-export.md -->
<script lang="ts">
  import { exportCsvUrl } from "../../api/client";
  import type { Project, Task } from "../../api/types";
  import { backupSummary } from "../../domain/backup";
  import { byDayGroups, dayTotals, filterRange, rangeLabel, weekDays } from "../../domain/history";
  import { formatDuration } from "../../domain/timers";
  import {
    history,
    historyNow,
    loadHistory,
    moveHistory,
    setHistoryProject,
  } from "../../state/history.svelte";
  import { backUp, backups, loadBackups } from "../../state/backup.svelte";
  import { serverNow, timers } from "../../state/timers.svelte";
  import { setView, view } from "../../state/view.svelte";
  import Button from "../../ui/Button.svelte";
  import ButtonGroup from "../../ui/ButtonGroup.svelte";
  import EntryRow from "./EntryRow.svelte";
  import SpentChips from "./SpentChips.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
  }

  let { projects, tasks }: Props = $props();

  const titles = $derived(new Map(projects.map((p) => [p.key, p.title])));
  const taskTitles = $derived(new Map(tasks.map((t) => [t.id, t.title])));
  const projectTitle = (key: string): string => titles.get(key) ?? key;
  const taskTitle = (id: string): string =>
    taskTitles.get(id) ?? history.data?.entries.find((e) => e.task_id === id)?.task_title ?? id;

  // The saved span (week by default) picks the range the first time the tab opens.
  if (history.range.span !== view.historySpan) historyNow(view.historySpan);

  // Reload when the range changes and after any change to the log (start, stop, edit, …).
  $effect(() => {
    void history.range;
    void timers.version;
    void loadHistory();
  });

  // The day's backup is made on the first use of the log, so look again after changes.
  $effect(() => {
    void timers.version;
    void loadBackups();
  });
  const tzOffset = -new Date().getTimezoneOffset();

  function setSpan(span: "week" | "month"): void {
    setView({ historySpan: span });
    historyNow(span);
  }

  const shown = $derived(
    history.data ? filterRange(history.data.entries, history.data.spent, history.project) : null,
  );
  const groups = $derived(shown ? byDayGroups(shown.entries) : []);
  const bars = $derived.by(() => {
    if (!history.data || history.range.span !== "week") return [];
    const byDay =
      history.project === null
        ? history.data.by_day
        : dayTotals(shown?.entries ?? [], new Date(history.data.now), history.range);
    return weekDays(history.range, byDay);
  });
  const barMax = $derived(Math.max(3600, ...bars.map((b) => b.seconds)));
  /** Projects with time in this range first, then the rest; for the filter. */
  const filterProjects = $derived.by(() => {
    const spentOn = history.data?.spent.by_project ?? {};
    return [...projects].sort(
      (a, b) =>
        Number(b.key in spentOn) - Number(a.key in spentOn) || a.title.localeCompare(b.title),
    );
  });
</script>

<section class="history" aria-label="History">
  <header>
    <Button aria-label="Previous {history.range.span}" onclick={() => moveHistory(-1)}>‹</Button>
    <h2 aria-live="polite">{rangeLabel(history.range)}</h2>
    <Button aria-label="Next {history.range.span}" onclick={() => moveHistory(1)}>›</Button>
    <Button onclick={() => historyNow()}>
      {history.range.span === "week" ? "This week" : "This month"}
    </Button>
    <ButtonGroup label="Span">
      <Button pressed={history.range.span === "week"} onclick={() => setSpan("week")}>Week</Button>
      <Button pressed={history.range.span === "month"} onclick={() => setSpan("month")}>
        Month
      </Button>
    </ButtonGroup>
    <label class="filter">
      Project
      <select
        value={history.project ?? ""}
        onchange={(ev) => setHistoryProject(ev.currentTarget.value || null)}
      >
        <option value="">All projects</option>
        {#each filterProjects as p (p.key)}
          <option value={p.key}>{p.title}</option>
        {/each}
      </select>
    </label>
    {#if history.loading}<span class="calm">Loading…</span>{/if}
  </header>

  {#if history.error}
    <p class="err" role="alert">Could not read the time log: {history.error}</p>
  {/if}

  {#if shown}
    <p class="totals">
      On tasks <strong>{formatDuration(shown.spent.tasks)}</strong>
      {#if shown.spent.session > 0}
        · Session <strong>{formatDuration(shown.spent.session)}</strong>
      {/if}
    </p>

    {#if bars.length > 0}
      <ol class="bars" aria-label="Time on tasks per day">
        {#each bars as b (b.date)}
          <li>
            <span class="bar-wrap">
              <span class="bar" style:height="{(b.seconds / barMax) * 100}%"></span>
            </span>
            <span class="day">{b.label}</span>
            <span class="t">{b.seconds >= 60 ? formatDuration(b.seconds) : "–"}</span>
          </li>
        {/each}
      </ol>
    {/if}

    <SpentChips spent={shown.spent} {projectTitle} {taskTitle} />

    {#each groups as g (g.date)}
      <h3>{g.label}</h3>
      <ol class="entries">
        {#each g.entries as e (e.id)}
          <EntryRow entry={e} {projects} {tasks} {projectTitle} />
        {/each}
      </ol>
    {:else}
      <p class="calm">No time recorded in this {history.range.span}.</p>
    {/each}
  {/if}

  <footer class="data" aria-label="Your data">
    <span class="label">Your data</span>
    <a class="link" href={exportCsvUrl(history.range, tzOffset)} download>
      Export this {history.range.span} (CSV)
    </a>
    <a class="link" href={exportCsvUrl(null, tzOffset)} download>Export everything</a>
    <span class="sep" aria-hidden="true">·</span>
    <span role="status">
      {backups.done ? "Backed up. " : ""}{backupSummary(
        backups.list,
        backups.keepDays,
        new Date(serverNow()),
      )}
    </span>
    <button type="button" class="link" disabled={backups.busy} onclick={() => backUp()}>
      Back up now
    </button>
    {#if backups.error}<span class="err" role="alert">{backups.error}</span>{/if}
  </footer>
</section>

<style>
  .history {
    padding: var(--space-3);
    font-size: var(--text-sm);
    max-height: calc(100vh - 150px);
    min-height: 420px;
    overflow-y: auto;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  h2 {
    margin: 0;
    min-width: 12em;
    text-align: center;
    font-size: var(--text-lg);
    font-weight: 600;
    color: var(--text-on-glass);
  }
  h3 {
    margin: var(--space-3) 0 0;
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--text-on-glass);
  }
  .filter {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-left: auto;
    color: var(--text-muted);
  }
  select {
    font: inherit;
    padding: 2px 6px;
    color: var(--text-ink);
    background: var(--surface-content);
    border: 1px solid var(--button-border);
    border-radius: var(--radius-sm);
  }
  .totals {
    margin: var(--space-3) 0 0;
    color: var(--text-muted);
  }
  .totals strong {
    color: var(--text-ink);
    font-weight: 600;
  }
  .bars {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: var(--space-2);
    list-style: none;
    margin: var(--space-2) 0 0;
    padding: 0;
    max-width: 640px;
  }
  .bars li {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }
  .bar-wrap {
    display: flex;
    align-items: flex-end;
    width: 100%;
    height: 72px;
    border-bottom: 1px solid var(--grid-line);
  }
  .bar {
    width: 100%;
    min-height: 0;
    border-radius: 4px 4px 0 0;
    background: var(--accent);
    opacity: 0.8;
  }
  .day {
    color: var(--text-ink);
  }
  .t {
    font-size: var(--text-xs);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .entries {
    list-style: none;
    margin: var(--space-1) 0 0;
    padding: 0;
    border-top: 1px solid var(--grid-line);
  }
  .calm {
    margin: var(--space-2) 0 0;
    color: var(--text-muted);
  }
  .data {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
    margin-top: var(--space-4);
    padding-top: var(--space-2);
    border-top: 1px solid var(--grid-line);
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .label {
    font-weight: 700;
    color: var(--text-on-glass);
  }
  .link {
    padding: 0;
    font: inherit;
    color: var(--accent);
    text-decoration: underline;
    background: none;
    border: none;
    cursor: pointer;
  }
  .link:disabled {
    cursor: default;
    opacity: 0.6;
  }
  .err {
    color: var(--danger);
    font-size: var(--text-xs);
  }
</style>
