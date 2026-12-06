<!-- The click path to a task's dates (milestone 3, step 04; WCAG 2.5.7: nothing here needs a
     drag). Opens from a bar, a card or a sidebar row; a native <dialog>, so Escape closes it,
     focus stays inside and returns to the button that opened it. Each date can be set,
     changed or removed; "One day" copies the start into the end. Saving writes the note
     (only its start/end lines) and offers Undo in the strip. Diagram: docs/logic/date-editor.md -->
<script lang="ts">
  import { checkDraft, describeDates, type DateDraft } from "../../domain/dateedit";
  import { closeDates, dates, saveDates } from "../../state/dates.svelte";
  import Button from "../../ui/Button.svelte";

  let dialog: HTMLDialogElement | undefined = $state();
  let draft: DateDraft = $state({ start: "", end: "" });
  let shownFor: string | null = null;

  const editing = $derived(dates.editing);
  const check = $derived(editing ? checkDraft(editing, draft) : null);
  const problem = $derived(check && !check.ok ? check.message : null);

  // Open on a new task: fresh inputs. A reload after "changed" keeps what was typed.
  $effect(() => {
    const e = editing;
    if (!dialog) return;
    if (e && shownFor !== e.taskId) {
      shownFor = e.taskId;
      draft = { start: e.start ?? "", end: e.end ?? "" };
      if (!dialog.open) dialog.showModal();
    } else if (!e) {
      shownFor = null;
      if (dialog.open) dialog.close();
    }
  });

  async function submit(ev: SubmitEvent): Promise<void> {
    ev.preventDefault();
    if (!check?.ok) return;
    if (check.same) {
      closeDates();
      return;
    }
    await saveDates(check.start, check.end);
  }

  function oneDay(): void {
    if (draft.start) draft.end = draft.start;
  }
</script>

<dialog
  bind:this={dialog}
  class="date-editor"
  aria-labelledby="date-editor-title"
  onclose={() => {
    if (dates.editing) closeDates();
  }}
>
  {#if editing}
    <form onsubmit={submit}>
      <h2 id="date-editor-title">Dates for “{editing.title}”</h2>
      <p class="hint">A horizon, not a deadline. Leave a date empty to have none.</p>

      <div class="field">
        <label for="date-start">Start</label>
        <input id="date-start" type="date" bind:value={draft.start} />
        <button
          type="button"
          class="link"
          disabled={draft.start === ""}
          aria-label="Remove the start"
          onclick={() => (draft.start = "")}
        >
          Remove
        </button>
      </div>
      <div class="field">
        <label for="date-end">End</label>
        <input id="date-end" type="date" bind:value={draft.end} min={draft.start || undefined} />
        <button
          type="button"
          class="link"
          disabled={draft.end === ""}
          aria-label="Remove the end"
          onclick={() => (draft.end = "")}
        >
          Remove
        </button>
      </div>
      <div class="quick">
        <button type="button" class="link" disabled={draft.start === ""} onclick={oneDay}>
          One day (end = start)
        </button>
      </div>

      <p class="now" aria-live="polite">
        Now: {describeDates(editing.start, editing.end)}
        {#if check?.ok && !check.same}· after saving: {describeDates(check.start, check.end)}{/if}
      </p>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      {#if dates.error}<p class="problem" role="alert">{dates.error}</p>{/if}

      <div class="actions">
        <Button onclick={() => closeDates()}>Cancel</Button>
        <Button type="submit" disabled={!check?.ok || dates.busy}>
          {dates.busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  {/if}
</dialog>

<style>
  .date-editor {
    width: min(380px, calc(100vw - 32px));
    padding: 0;
    color: var(--text-ink);
    font-size: var(--text-sm);
    background: var(--surface-content);
    border: 1px solid var(--border-edge);
    border-radius: var(--radius-window);
    box-shadow: var(--shadow-window);
  }
  .date-editor::backdrop {
    background: rgb(0 20 40 / 0.18);
  }
  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
  }
  h2 {
    margin: 0;
    font-size: var(--text-md);
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .hint,
  .now {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
  .field {
    display: grid;
    grid-template-columns: 3.5em 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }
  label {
    font-weight: 600;
  }
  input {
    font: inherit;
    padding: 4px 6px;
    color: var(--text-ink);
    background: var(--surface-content);
    border: 1px solid var(--button-border);
    border-radius: var(--radius-sm);
  }
  .quick {
    padding-left: calc(3.5em + var(--space-2));
  }
  .link {
    padding: 0;
    font: inherit;
    font-size: var(--text-xs);
    color: var(--accent);
    text-decoration: underline;
    background: none;
    border: none;
    cursor: pointer;
  }
  .link:disabled {
    color: var(--text-muted);
    text-decoration: none;
    cursor: default;
    opacity: 0.6;
  }
  .problem {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--danger);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-1);
  }
</style>
