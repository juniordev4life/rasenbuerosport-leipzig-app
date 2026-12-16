<script>
let {
	odds = null,
	joker = $bindable(null),
	controllerColors = $bindable({}),
	onAnpfiff,
	onBack,
} = $props();
</script>

<output data-testid="poster-odds">{odds ? "odds" : "none"}</output>
<output data-testid="poster-joker">{joker ? joker.playerId : "none"}</output>
<output data-testid="poster-colors">{JSON.stringify(controllerColors)}</output>
<button type="button" onclick={() => (joker = { side: "away", playerId: "lena" })}>draw-joker</button>
<button type="button" onclick={() => (controllerColors = { jay: "yellow", lena: "pink", mo: "cyan" })}>pick-colors</button>
<button type="button" onclick={onAnpfiff}>anpfiff</button>
<button type="button" onclick={onBack}>back</button>
