<!-- The app frame: Win7-style glass with the top gloss. Holds a title bar,
     an optional toolbar row and the window body. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    subtitle?: string;
    toolbar?: Snippet;
    children: Snippet;
  }

  let { title, subtitle, toolbar, children }: Props = $props();
</script>

<section class="window" aria-label={title}>
  <header class="titlebar">
    <span class="orb" aria-hidden="true"></span>
    <h1>{title}</h1>
    {#if subtitle}<span class="subtitle">— {subtitle}</span>{/if}
  </header>
  {#if toolbar}
    <div class="toolbar">{@render toolbar()}</div>
  {/if}
  <div class="body">{@render children()}</div>
</section>

<style>
  .window {
    position: relative;
    max-width: 1420px;
    margin: 0 auto;
    padding: 0 var(--space-2) var(--space-2);
    border-radius: var(--radius-window);
    background: var(--surface-glass);
    backdrop-filter: blur(var(--glass-blur)) saturate(150%);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(150%);
    border: 1px solid var(--border-edge);
    box-shadow:
      var(--shadow-window),
      inset 0 0 0 1px var(--border-glass);
  }
  .titlebar {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 40px;
    padding: 0 var(--space-1);
    color: var(--text-on-glass);
    text-shadow: var(--glow-on-glass);
  }
  .titlebar::before {
    content: "";
    position: absolute;
    inset: 0 calc(-1 * var(--space-2));
    border-radius: var(--radius-window) var(--radius-window) 0 0;
    background: var(--gloss);
    pointer-events: none;
  }
  h1 {
    margin: 0;
    font-size: var(--text-md);
    font-weight: 600;
  }
  .subtitle {
    opacity: 0.7;
  }
  .orb {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background:
      radial-gradient(circle at 35% 30%, #fff 0 18%, transparent 19%),
      radial-gradient(circle at 50% 50%, var(--project-lagoon), var(--project-ocean));
    box-shadow:
      inset 0 -2px 4px rgb(0 0 0 / 0.2),
      0 1px 2px rgb(0 0 0 / 0.2);
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-1) var(--space-2);
  }
</style>
