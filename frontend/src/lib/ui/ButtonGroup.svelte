<!-- Joins Buttons into a segmented control. Needs a label for screen readers. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    children: Snippet;
  }

  let { label, children }: Props = $props();
</script>

<div class="button-group" role="group" aria-label={label}>{@render children()}</div>

<style>
  .button-group {
    display: inline-flex;
  }
</style>
