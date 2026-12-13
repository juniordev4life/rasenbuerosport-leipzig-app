<script>
import { getTranslate } from "@tolgee/svelte";
import TrophyRoom from "#lib/components/trophies/TrophyRoom.svelte";
import { page } from "$app/state";

const { t } = getTranslate();

const playerId = $derived(page.params.id);
</script>

<svelte:head>
	<title>RasenBürosport - {$t("trophies.hero.title")}</title>
</svelte:head>

{#if playerId}
	<TrophyRoom {playerId} />
{/if}
