<!-- Opaque content surface inside the glass frame: where reading happens. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label?: string;
    children: Snippet;
  }

  let { label, children }: Props = $props();
</script>

<div class="panel" role={label ? "region" : undefined} aria-label={label}>
  {@render children()}
</div>

<style>
  .panel {
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: calc(var(--radius-window) - 3px);
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.05);
    overflow: auto;
  }
</style>
