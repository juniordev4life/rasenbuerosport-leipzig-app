<script>
let { jokerGame = false, onEndMatch } = $props();
</script>

<output data-testid="live">{jokerGame ? "joker" : "plain"}</output>
<button
	type="button"
	onclick={() => onEndMatch({ scoreHome: 1, scoreAway: 2, scoreTimeline: [{ event_type: "goal" }] })}
>end-match</button>
