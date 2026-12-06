<!-- The look of one task bar, in a project's color. Position and size come from the
     parent (calendar, step 06). Style follows <html data-bars="gloss|flat">. -->
<script lang="ts">
  interface Props {
    color: string;
    label: string;
    state?: "idle" | "active" | "done";
    /** The label is longer than the bar: fade its end out instead of "…" (M3 step 05). */
    fade?: boolean;
    /** A timer runs on this task (T18 b): a soft ring in the running colour. */
    running?: boolean;
  }

  let { color, label, state = "idle", fade = false, running = false }: Props = $props();
  const icon = $derived(state === "done" ? "✓" : state === "active" ? "▸" : "");
</script>

<span class="bar" class:done={state === "done"} class:running style:--c={color}>
  {#if icon}<span class="icon" aria-hidden="true">{icon}</span>{/if}
  <span class="label" class:fade>{label}</span>
</span>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 22px;
    padding: 0 var(--space-2);
    border-radius: var(--radius-bar);
    font-size: var(--text-xs);
    white-space: nowrap;
    overflow: hidden;
    /* gloss (default) */
    color: #fff;
    text-shadow: 0 1px 1px rgb(0 0 0 / 0.35);
    background:
      linear-gradient(
        180deg,
        rgb(255 255 255 / 0.55) 0%,
        rgb(255 255 255 / 0.12) 50%,
        rgb(255 255 255 / 0) 52%
      ),
      linear-gradient(
        180deg,
        color-mix(in srgb, var(--c) 80%, white),
        var(--c) 60%,
        color-mix(in srgb, var(--c) 85%, black)
      );
    border: 1px solid color-mix(in srgb, var(--c) 70%, black);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.6),
      0 1px 3px rgb(0 0 0 / 0.18);
  }
  :global([data-bars="flat"]) .bar {
    color: color-mix(in srgb, var(--c) 62%, black);
    text-shadow: none;
    font-weight: 600;
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.55) 0, rgb(255 255 255 / 0) 45%),
      color-mix(in srgb, var(--c) 32%, white);
    border: none;
    border-left: 3px solid var(--c);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 28%, transparent);
  }
  .done {
    opacity: 0.55;
  }
  :global([data-bars="flat"]) .done {
    opacity: 0.72;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* the bar keeps its closed end; only the name fades before it. Less padding, so even a
     one-day bar shows the first letters. */
  .bar:has(.label.fade) {
    gap: 3px;
    padding: 0 0 0 5px;
  }
  .label.fade {
    min-width: 0;
    text-overflow: clip;
    mask-image: linear-gradient(90deg, #000 calc(100% - 18px), transparent);
  }
  .icon {
    font-size: 10px;
  }
  /* T18 b: a timer runs on it. The ring is the colour of the today line and the running
     worked piece, so "now" reads the same everywhere. Calm: a slow breath, none if the
     person asks for less motion. */
  .bar.running,
  :global([data-bars="flat"]) .bar.running {
    box-shadow:
      0 0 0 2px var(--today),
      0 0 8px color-mix(in srgb, var(--today) 60%, transparent);
    animation: breathe 2.4s ease-in-out infinite;
  }
  .bar.running.done {
    opacity: 1;
  }
  @keyframes breathe {
    50% {
      box-shadow:
        0 0 0 2px var(--today),
        0 0 2px color-mix(in srgb, var(--today) 30%, transparent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bar.running {
      animation: none;
    }
  }
</style>
