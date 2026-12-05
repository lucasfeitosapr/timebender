<script lang="ts">
  // Step 04: theme preview over real vault data. The sidebar (05), calendar (06)
  // and board (07) replace the body of this window.
  import { onMount } from "svelte";
  import { groupByProject } from "./lib/domain/group";
  import { projectColor } from "./lib/domain/palette";
  import { theme, setTheme } from "./lib/state/theme.svelte";
  import { vault, loadVault } from "./lib/state/vault.svelte";
  import { AERO_LEVELS } from "./lib/theme/prefs";
  import Button from "./lib/ui/Button.svelte";
  import ButtonGroup from "./lib/ui/ButtonGroup.svelte";
  import GlassWindow from "./lib/ui/GlassWindow.svelte";
  import Panel from "./lib/ui/Panel.svelte";
  import ProjectBar from "./lib/ui/ProjectBar.svelte";
  import Swatch from "./lib/ui/Swatch.svelte";

  onMount(loadVault);

  const projects = $derived(vault.data?.projects ?? []);
  const tasksByProject = $derived(groupByProject(vault.data?.tasks ?? []));
</script>

<GlassWindow title="TimeBender" subtitle={vault.data?.vault_name ?? "…"}>
  {#snippet toolbar()}
    <ButtonGroup label="Bar style">
      <Button pressed={theme.bars === "gloss"} onclick={() => setTheme({ bars: "gloss" })}>
        Glossy bars
      </Button>
      <Button pressed={theme.bars === "flat"} onclick={() => setTheme({ bars: "flat" })}>
        Flat bars
      </Button>
    </ButtonGroup>
    <ButtonGroup label="Aero intensity">
      {#each AERO_LEVELS as level (level)}
        <Button pressed={theme.aero === level} onclick={() => setTheme({ aero: level })}>
          Aero {level}
        </Button>
      {/each}
    </ButtonGroup>
    <span class="spacer"></span>
    <Button onclick={loadVault} disabled={vault.loading}>Reload vault</Button>
  {/snippet}

  <Panel label="Projects">
    {#if vault.error}
      <p class="note">
        Backend not reachable ({vault.error}). Is <code>python -m timebender</code> running?
      </p>
    {:else if !vault.data}
      <p class="note">Reading the vault…</p>
    {:else}
      <ul class="projects">
        {#each projects as project, i (project.key)}
          {@const color = projectColor(i)}
          <li>
            <span class="name"><Swatch {color} /> {project.title}</span>
            <span class="count">{project.task_count}</span>
            <span class="bars">
              {#each (tasksByProject.get(project.key) ?? []).slice(0, 3) as task (task.id)}
                <ProjectBar
                  {color}
                  label={task.title}
                  state={task.status === "done"
                    ? "done"
                    : task.status === "in-progress"
                      ? "active"
                      : "idle"}
                />
              {/each}
            </span>
          </li>
        {/each}
      </ul>
      <p class="note">
        {vault.data.tasks.length} tasks · {projects.length} projects ·
        {vault.data.issues.length} issues · theme preview (step 04)
      </p>
    {/if}
  </Panel>
</GlassWindow>

<style>
  .spacer {
    flex: 1;
  }
  .projects {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .projects li {
    display: grid;
    grid-template-columns: 240px 32px 1fr;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--grid-line);
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: 600;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .count {
    color: var(--text-muted);
    font-size: var(--text-xs);
    text-align: right;
  }
  .bars {
    display: flex;
    gap: var(--space-2);
    min-width: 0;
  }
  .bars :global(.bar) {
    flex: 0 1 220px;
    min-width: 0;
  }
  .note {
    margin: 0;
    padding: var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
</style>
