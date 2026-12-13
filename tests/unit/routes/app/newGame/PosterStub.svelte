<script>
let { odds = null, joker = $bindable(null), onAnpfiff, onBack } = $props();
</script>

<output data-testid="poster-odds">{odds ? "odds" : "none"}</output>
<output data-testid="poster-joker">{joker ? joker.playerId : "none"}</output>
<button type="button" onclick={() => (joker = { side: "away", playerId: "lena" })}>draw-joker</button>
<button type="button" onclick={onAnpfiff}>anpfiff</button>
<button type="button" onclick={onBack}>back</button>
