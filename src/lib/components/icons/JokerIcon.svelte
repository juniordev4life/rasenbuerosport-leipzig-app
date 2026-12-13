<script>
import Icon from "./Icon.svelte";

/** A playing card with a star: the underdog joker. */
let { size = 20, strokeWidth = 2.2 } = $props();
</script>

<Icon {size} {strokeWidth}>
	{#snippet children()}
		<rect x="5" y="2.5" width="14" height="19" rx="2" />
		<path d="M12 7.5l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z" />
	{/snippet}
</Icon>
