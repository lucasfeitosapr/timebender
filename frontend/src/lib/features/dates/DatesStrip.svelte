<!-- One line under the timers strip after a date write (milestone 3, step 04): what changed,
     with "Undo" (no "are you sure?" before a write: undo instead). Also an undo's result, or
     a refusal when the editor is already closed. Hidden when there is nothing to say. -->
<script lang="ts">
  import { dates, dismissDates, undoDates } from "../../state/dates.svelte";
</script>

{#if dates.undo || dates.note || (dates.error && !dates.editing)}
  <p class="dates-strip" role="status">
    {#if dates.error && !dates.editing}
      <span class="problem">{dates.error}</span>
    {:else if dates.undo}
      <span>Dates saved in the note. {dates.undo.label}</span>
      <button type="button" class="link" disabled={dates.busy} onclick={() => void undoDates()}>
        Undo
      </button>
    {:else if dates.note}
      <span>{dates.note}</span>
    {/if}
    <button type="button" class="link close" aria-label="Hide this message" onclick={dismissDates}>
      ×
    </button>
  </p>
{/if}

<style>
  .dates-strip {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-2);
    padding: var(--space-1) var(--space-3);
    font-size: var(--text-xs);
    color: var(--text-muted);
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: calc(var(--radius-window) - 3px);
  }
  .problem {
    color: var(--danger);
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
  .close {
    margin-left: auto;
    font-size: var(--text-sm);
    text-decoration: none;
    color: var(--text-muted);
  }
</style>
