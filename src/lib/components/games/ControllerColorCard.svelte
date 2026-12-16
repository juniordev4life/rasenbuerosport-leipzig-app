<script>
import { getTranslate } from "@tolgee/svelte";
import CheckIcon from "#lib/components/icons/CheckIcon.svelte";
import PlayerAvatar from "#lib/components/ui/PlayerAvatar.svelte";
import {
	CONTROLLER_COLORS,
	pickControllerColor,
} from "#lib/utils/controllerColors.utils.js";
import { realPlayerIds } from "#lib/utils/joker.utils.js";

/**
 * Controller colour per person on the match poster (2v1, 2v2 and up). FC27
 * draws a coloured triangle above each human's player; the capture pipeline
 * finds goals per colour, and this pick turns "pink scored" into a person.
 * Required: the poster keeps kick-off locked while `missing` > 0 and points
 * the button at the hint (`hintId`). Rows are grouped by side; each row is a
 * group of toggle buttons (`aria-pressed`). A colour someone else holds moves
 * over, tapping the own colour again clears it. Colour is never the only
 * signal: a free swatch shows the colour's short name, a taken one the
 * holder's initials, the own one a check mark.
 *
 * `colors` is `{ [playerId]: color }`; the wizard owns it, prefills it from
 * the last game on this device and sends it with the game.
 *
 * @type {{
 *   homePlayers: string[],
 *   awayPlayers: string[],
 *   allPlayers: Array<{ id: string, username: string, avatar_url?: string|null }>,
 *   colors?: Record<string, string>,
 *   missing?: number,
 *   hintId?: string,
 * }}
 */
let {
	homePlayers = [],
	awayPlayers = [],
	allPlayers = [],
	colors = $bindable({}),
	missing = 0,
	hintId = undefined,
} = $props();

const { t } = getTranslate();
const uid = $props.id();

const sides = $derived(
	[
		{ side: "home", ids: realPlayerIds(homePlayers) },
		{ side: "away", ids: realPlayerIds(awayPlayers) },
	].filter((g) => g.ids.length > 0),
);

/** @param {string} id */
function playerOf(id) {
	return allPlayers.find((p) => p.id === id) ?? { id, username: "?" };
}

/**
 * @param {string} id
 * @param {string} color
 */
function pick(id, color) {
	colors = pickControllerColor(colors, id, color);
}

/** @param {string} color */
function ownerName(color) {
	const owner = Object.entries(colors).find(([, c]) => c === color)?.[0];
	return owner ? playerOf(owner).username : null;
}

/**
 * Up to two letters for a taken swatch, e.g. "Jay" -> "JA".
 * @param {string} name
 */
function initials(name) {
	return (
		name
			.replace(/[^\p{L}\p{N}]/gu, "")
			.slice(0, 2)
			.toUpperCase() || "?"
	);
}
</script>

<section class="card controller-card" aria-labelledby="{uid}-title" data-testid="controller-color-card">
	<header class="head">
		<div class="head-text">
			<h2 id="{uid}-title" class="title">{$t("new_game.controller.title")}</h2>
			<p class="sub">{$t("new_game.controller.subtitle")}</p>
		</div>
	</header>

	{#each sides as group (group.side)}
		<div class="side-group">
			<h3 class="label side">{$t(group.side === "home" ? "new_game.home" : "new_game.away")}</h3>
			<ul class="rows">
				{#each group.ids as id (id)}
					{@const player = playerOf(id)}
					<li class="row">
						<span class="who">
							<PlayerAvatar {player} size={32} />
							<span class="name">{player.username}</span>
						</span>
						<span class="swatches" role="group" aria-label={$t("new_game.controller.row_label", { name: player.username })}>
							{#each CONTROLLER_COLORS as color (color)}
								{@const selected = colors[id] === color}
								{@const holder = !selected ? ownerName(color) : null}
								<button
									type="button"
									class="swatch swatch-{color}"
									class:selected
									class:taken={holder}
									aria-pressed={selected}
									aria-label={holder
										? $t("new_game.controller.color_taken", {
												color: $t(`new_game.controller.color_${color}`),
												name: holder,
											})
										: $t(`new_game.controller.color_${color}`)}
									onclick={() => pick(id, color)}
								>
									<span class="mark" aria-hidden="true">
										{#if selected}<CheckIcon size={18} strokeWidth={3} />{:else if holder}{initials(holder)}{:else}{$t(`new_game.controller.short_${color}`)}{/if}
									</span>
								</button>
							{/each}
						</span>
					</li>
				{/each}
			</ul>
		</div>
	{/each}

	<p id={hintId} class="hint" class:pending={missing > 0} aria-live="polite">
		{missing > 0
			? $t("new_game.controller.missing", { count: missing })
			: $t("new_game.controller.complete")}
	</p>
</section>

<style>
.controller-card {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 16px;
}

.head-text {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.title {
	margin: 0;
	font-family: var(--font-cond);
	font-size: 19px;
	font-weight: 700;
	letter-spacing: 0.02em;
	text-transform: uppercase;
}

.sub,
.hint {
	margin: 0;
	color: var(--color-muted);
	font-size: 13px;
	line-height: 1.4;
}

.side-group {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.side {
	margin: 0;
	color: var(--color-muted);
}

.hint.pending {
	color: var(--color-ink);
	font-weight: 600;
}

.rows {
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
}

.who {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.name {
	overflow: hidden;
	font-weight: 600;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.swatches {
	display: flex;
	flex-shrink: 0;
	gap: 6px;
}

.swatch {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	padding: 0;
	border: 2px solid transparent;
	border-radius: 50%;
	cursor: pointer;
	box-shadow: inset 0 0 0 1px var(--color-muted);
}

.swatch-yellow { background: var(--color-fc-yellow); }
.swatch-cyan { background: var(--color-fc-cyan); }
.swatch-pink { background: var(--color-fc-pink); }
.swatch-purple { background: var(--color-fc-purple); }

.swatch.taken {
	box-shadow: inset 0 0 0 3px var(--color-surface), inset 0 0 0 4px var(--color-muted);
}

.swatch.selected {
	border-color: var(--color-ink);
}

.mark {
	display: inline-flex;
	color: var(--color-on-fc);
	font-size: 12px;
	font-weight: 700;
	letter-spacing: 0.02em;
	line-height: 1;
}

.swatch-purple .mark {
	color: var(--color-on-fc-purple);
}

@media (max-width: 420px) {
	/* Phones: name on top, the four swatches in a full-width row below, so
	 * neither the names nor the 44 px targets have to shrink. */
	.row {
		flex-direction: column;
		align-items: stretch;
		gap: 6px;
	}

	.swatches {
		justify-content: space-between;
		gap: 8px;
	}
}
</style>
