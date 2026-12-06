<!-- The attach dropdown (steps 04, 05): "Nothing attached", then each project in sidebar
     order with "Just the project" and its open tasks, then tasks with no project. Values are
     `choiceOf` strings ("task:…", "project:…", "none"); `bodyOf` turns them into a body. -->
<script lang="ts">
  import type { Project, Task } from "../../api/types";
  import { attachGroups } from "../../domain/attach";
  import { orderProjects } from "../../domain/sidebar";
  import { sidebar } from "../../state/sidebar.svelte";

  interface Props {
    projects: readonly Project[];
    tasks: readonly Task[];
    value: string;
    /** The task attached now: listed even when done. */
    keep?: string | null;
    disabled?: boolean;
    label?: string;
    onchoose?: (choice: string) => void;
  }

  let {
    projects,
    tasks,
    value = $bindable(),
    keep = null,
    disabled = false,
    label = "Attach to",
    onchoose,
  }: Props = $props();

  const titles = $derived(new Map(projects.map((p) => [p.key, p.title])));
  const order = $derived(
    orderProjects(
      projects.map((p) => p.key),
      sidebar.order,
    ),
  );
  const groups = $derived(attachGroups(order, tasks, titles, keep));
</script>

<label>
  <span class="sr-only">{label}</span>
  <select bind:value {disabled} onchange={(ev) => onchoose?.(ev.currentTarget.value)}>
    <option value="none">Nothing attached</option>
    {#each groups as g (g.key ?? "")}
      <optgroup label={g.title}>
        {#if g.key}
          <option value="project:{g.key}">Just the project</option>
        {/if}
        {#each g.tasks as t (t.id)}
          <option value="task:{t.id}">{t.title}</option>
        {/each}
      </optgroup>
    {/each}
  </select>
</label>

<style>
  select {
    max-width: 22em;
    font: inherit;
    padding: 2px 4px;
    color: var(--text-ink);
    background: var(--surface-content);
    border: 1px solid var(--button-border);
    border-radius: var(--radius-sm);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
