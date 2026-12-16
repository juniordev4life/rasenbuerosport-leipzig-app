<script>
let { homePlayers = $bindable([]), awayPlayers = $bindable([]), onNext } = $props();
</script>

<button type="button" onclick={() => { homePlayers = ["jay"]; awayPlayers = ["lena", "mo"]; }}>lineup-a</button>
<button type="button" onclick={() => { homePlayers = ["jay"]; awayPlayers = ["lena"]; }}>lineup-b</button>
<button type="button" onclick={() => { homePlayers = ["jay", "__guest__1"]; awayPlayers = ["lena", "mo"]; }}>lineup-guest</button>
<button type="button" onclick={onNext}>to-poster</button>
