<script lang="ts">
let dialog = $state<HTMLDialogElement | null>(null)
const chips = [
  { label: 'Open', tone: 'accent' },
  { label: 'Urgent', tone: 'danger' },
  { label: 'Billing', tone: 'neutral' },
]
</script>

<div class="stack">
  <div class="chips">
    {#each chips as chip (chip.label)}<span class="chip" data-tone={chip.tone}>{chip.label}</span>{/each}
  </div>
  <button class="button" data-tone="danger" type="button" onclick={() => dialog?.showModal()}>
    Delete
  </button>
  <dialog bind:this={dialog} class="dialog" aria-labelledby="title" aria-describedby="description">
    <header>
      <h2 id="title">Delete ticket</h2>
      <button class="close" type="button" aria-label="Close" onclick={() => dialog?.close()}>×</button>
    </header>
    <p id="description">This cannot be undone.</p>
    <p>The ticket and its replies are removed.</p>
    <footer>
      <button class="button" data-tone="danger" type="button" onclick={() => dialog?.close()}>
        Delete
      </button>
    </footer>
  </dialog>
</div>

<style>
.stack { display: flex; flex-direction: column; gap: 16px; align-items: flex-start; font: 14px/1.5 system-ui, sans-serif; }
.chips { display: flex; gap: 8px; flex-wrap: wrap; }
.chip { padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; background: #eef0f3; color: #30343b; }
.chip[data-tone='accent'] { background: #e3ecff; color: #1d3fae; }
.chip[data-tone='danger'] { background: #ffe4e1; color: #a1241a; }
.button { height: 36px; padding: 0 14px; border: 0; border-radius: 8px; font: inherit; font-weight: 500; color: #fff; background: #2f5be7; cursor: pointer; transition: background 120ms ease; }
.button:hover { background: #2549c4; }
.button:focus-visible, .close:focus-visible { outline: 2px solid #2f5be7; outline-offset: 2px; }
.button[data-tone='danger'] { background: #c8362b; }
.button[data-tone='danger']:hover { background: #a82c23; }
.dialog { width: min(480px, calc(100vw - 32px)); padding: 20px; border: 1px solid #d9dce2; border-radius: 12px; box-shadow: 0 16px 48px rgb(0 0 0 / 0.2); }
.dialog::backdrop { background: rgb(15 18 24 / 0.5); }
.dialog[open] { animation: enter 160ms ease-out; }
header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
h2 { margin: 0; font-size: 16px; }
.close { width: 28px; height: 28px; border: 0; border-radius: 6px; background: transparent; font-size: 18px; cursor: pointer; }
.close:hover { background: #eef0f3; }
footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
@keyframes enter { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
@media (prefers-reduced-motion: reduce) { .dialog[open] { animation: none; } }
</style>
