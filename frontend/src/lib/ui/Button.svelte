<!-- Glossy Win7 button. `pressed` makes it a toggle (aria-pressed). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  interface Props extends Omit<HTMLButtonAttributes, "children"> {
    pressed?: boolean;
    children: Snippet;
  }

  let { pressed, children, type = "button", ...rest }: Props = $props();
</script>

<button {type} aria-pressed={pressed} class:pressed {...rest}>
  {@render children()}
</button>

<style>
  button {
    font: inherit;
    font-size: var(--text-sm);
    color: var(--text-ink);
    padding: 5px 14px;
    border-radius: var(--radius-sm);
    background: var(--button-bg);
    border: 1px solid var(--button-border);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.8);
    cursor: pointer;
    transition: box-shadow var(--dur-fast) var(--ease);
  }
  button:hover {
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.8),
      var(--button-glow);
  }
  button:disabled {
    opacity: 0.55;
    cursor: default;
    box-shadow: none;
  }
  .pressed {
    font-weight: 600;
    border-color: var(--accent);
    background: var(--gloss), color-mix(in srgb, var(--accent) 22%, white);
  }
  /* Inside a ButtonGroup the buttons join into one segmented control */
  :global(.button-group) button {
    border-radius: 0;
    margin-left: -1px;
  }
  :global(.button-group) button:first-child {
    border-radius: var(--radius-sm) 0 0 var(--radius-sm);
    margin-left: 0;
  }
  :global(.button-group) button:last-child {
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  }
</style>
