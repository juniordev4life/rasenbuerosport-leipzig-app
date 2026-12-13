<script>
import { getTranslate } from "@tolgee/svelte";
import JokerCard from "#lib/components/games/JokerCard.svelte";
import WinChanceBar from "#lib/components/games/WinChanceBar.svelte";
import Sheet from "#lib/components/ui/Sheet.svelte";
import { realPlayerIds } from "#lib/utils/joker.utils.js";

/**
 * The joker decision of the rematch path: a rematch skips the poster, so
 * when its lineup is joker-eligible this sheet shows the win chance and
 * the joker card once before the live step. There is no close button;
 * the only ways out are kick-off (with or without the joker) and cancel.
 *
 * @type {{
 *   odds: object,
 *   homePlayers: string[],
 *   awayPlayers: string[],
 *   allPlayers: Array<{ id: string, username: string, avatar_url?: string|null }>,
 *   joker?: { side: "home"|"away", playerId: string }|null,
 *   onAnpfiff: () => void,
 *   onCancel: () => void,
 * }}
 */
let {
	odds,
	homePlayers = [],
	awayPlayers = [],
	allPlayers = [],
	joker = $bindable(null),
	onAnpfiff,
	onCancel,
} = $props();

const { t } = getTranslate();

/** @param {string[]} ids */
function names(ids) {
	return realPlayerIds(ids).map(
		(id) => allPlayers.find((p) => p.id === id)?.username ?? "?",
	);
}
</script>

<Sheet title={$t("new_game.joker.sheet_title")}>
	<div class="flex flex-col gap-3">
		<WinChanceBar {odds} homeNames={names(homePlayers)} awayNames={names(awayPlayers)} />
		<JokerCard {odds} {homePlayers} {awayPlayers} {allPlayers} bind:joker />
		<div class="grid grid-cols-2 gap-2">
			<button type="button" class="btn btn-secondary btn-lg" onclick={onCancel}>
				{$t("new_game.cancel")}
			</button>
			<button type="button" class="btn btn-primary btn-lg" onclick={onAnpfiff}>
				{joker ? $t("new_game.joker.kickoff") : $t("new_game.poster.anpfiff_cta")}
			</button>
		</div>
	</div>
</Sheet>
