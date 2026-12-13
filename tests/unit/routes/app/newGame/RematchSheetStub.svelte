<script>
let { joker = $bindable(null), onAnpfiff, onCancel } = $props();
</script>

<output data-testid="sheet">sheet</output>
<button type="button" onclick={() => (joker = { side: "away", playerId: "lena" })}>sheet-draw</button>
<button type="button" onclick={onAnpfiff}>sheet-anpfiff</button>
<button type="button" onclick={onCancel}>sheet-cancel</button>
