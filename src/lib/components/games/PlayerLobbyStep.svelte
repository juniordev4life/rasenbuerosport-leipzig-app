<script>
import { getTranslate } from "@tolgee/svelte";
import LobbyAvatarStrip from "$lib/components/games/LobbyAvatarStrip.svelte";
import RandomLineupPanel from "$lib/components/games/RandomLineupPanel.svelte";
import { LOBBY_MODES } from "$lib/utils/lobbyMode.utils.js";
import { sortPlayersByGamesPlayed } from "$lib/utils/lobbyPlayers.utils.js";
import {
	LOBBY_MAX_PER_SIDE,
	SIDE_GUEST_IDS,
} from "$lib/utils/randomLineup.utils.js";

/**
 * Step 1 of the new-game wizard, in one of two modes (picked in the
 * wizard's hero):
 *
 * - "manual" (default): players pick their side in two team cards
 *   (home, away; stacked on phones, side by side from `lg`). The same
 *   avatar set is rendered in both cards; tapping an avatar toggles
 *   assignment to that side, and a player picked on one side is
 *   dimmed/disabled on the other. Each side ends with one guest tile
 *   (`__guest__home` / `__guest__away`), max one guest per side.
 * - "random": players only say who is in, and `RandomLineupPanel` draws
 *   the sides. The result lands in the same `homePlayers`/`awayPlayers`,
 *   so the rest of the wizard does not know the difference.
 *
 * Players are ordered by games played, so the regulars fill the tiles
 * that are visible without scrolling.
 *
 * @type {{
 *   allPlayers: Array<{ id: string, username: string, avatar_url?: string|null, games_played?: number }>,
 *   mode?: "manual"|"random",
 *   homePlayers: string[],
 *   awayPlayers: string[],
 *   participants?: string[],
 *   onNext: () => void,
 *   onCancel: () => void,
 *   onAdjust?: () => void,
 * }}
 */
let {
	allPlayers = [],
	mode = LOBBY_MODES.MANUAL,
	homePlayers = $bindable([]),
	awayPlayers = $bindable([]),
	participants = $bindable([]),
	onNext,
	onCancel,
	onAdjust = () => {},
} = $props();

const { t } = getTranslate();
const uid = $props.id();

const isValid = $derived(homePlayers.length >= 1 && awayPlayers.length >= 1);
const orderedPlayers = $derived(sortPlayersByGamesPlayed(allPlayers));

function getPlayerSide(id) {
	if (homePlayers.includes(id)) return "home";
	if (awayPlayers.includes(id)) return "away";
	return null;
}

/**
 * Toggle the player's assignment for the side that was tapped.
 * - Unassigned → add to this side (if room)
 * - Already on this side → remove
 * - On the OTHER side → ignored (the avatar is rendered disabled there)
 */
function toggleOnSide(id, side) {
	const current = getPlayerSide(id);
	if (current === side) {
		if (side === "home") homePlayers = homePlayers.filter((p) => p !== id);
		else awayPlayers = awayPlayers.filter((p) => p !== id);
		return;
	}
	if (current !== null) return;
	if (side === "home" && homePlayers.length < LOBBY_MAX_PER_SIDE) {
		homePlayers = [...homePlayers, id];
	} else if (side === "away" && awayPlayers.length < LOBBY_MAX_PER_SIDE) {
		awayPlayers = [...awayPlayers, id];
	}
}

/**
 * Tiles of one team card: every player, then that side's guest. The guest
 * comes LAST — it is the least-used slot, so the visible tiles go to the
 * regulars. The home guest doubles as the onboarding anchor; the away copy
 * has none, so the tour has a single, unambiguous target.
 *
 * @param {"home"|"away"} side
 */
function sideTiles(side) {
	const mine = side === "home" ? homePlayers : awayPlayers;
	return [
		...orderedPlayers.map((p) => ({
			id: p.id,
			name: p.username,
			avatarUrl: p.avatar_url ?? null,
			guest: false,
		})),
		{
			id: SIDE_GUEST_IDS[side],
			name: $t("new_game.guest"),
			avatarUrl: null,
			guest: true,
			onboardingId: side === "home" ? "lobby-guest" : null,
		},
	].map((tile) => {
		const current = getPlayerSide(tile.id);
		return {
			...tile,
			pressed: current === side,
			disabled: current !== null && current !== side,
		};
	});
}

const homeTiles = $derived(sideTiles("home"));
const awayTiles = $derived(sideTiles("away"));
</script>

{#snippet pickerSide(side, tiles)}
	{@const picked = side === "home" ? homePlayers.length : awayPlayers.length}
	<section class="card team-card team-{side}" aria-labelledby="{uid}-{side}">
		<header class="team-head">
			<span class="team-dot" aria-hidden="true"></span>
			<h2 id="{uid}-{side}" class="section-title team-title">
				{side === "home" ? $t("new_game.home") : $t("new_game.away")}
			</h2>
			<span class="team-count">{picked} {$t("new_game.lobby.of")} {LOBBY_MAX_PER_SIDE}</span>
		</header>
		<LobbyAvatarStrip
			{tiles}
			onToggle={(id) => toggleOnSide(id, side)}
			onboardingId={side === "home" ? "lobby-home" : "lobby-away"}
		/>
	</section>
{/snippet}

{#if mode === LOBBY_MODES.RANDOM}
	<RandomLineupPanel
		players={orderedPlayers}
		bind:participants
		bind:homePlayers
		bind:awayPlayers
		{onNext}
		{onCancel}
		{onAdjust}
	/>
{:else}
	<div class="lobby">
		{@render pickerSide("home", homeTiles)}

		<p class="center-hint">{$t("new_game.lobby.center_hint")}</p>

		{@render pickerSide("away", awayTiles)}

		<div class="actions">
			<button type="button" onclick={onCancel} class="btn btn-secondary btn-lg">
				{$t("new_game.cancel")}
			</button>
			<button
				type="button"
				onclick={onNext}
				disabled={!isValid}
				data-onboarding="lobby-next"
				class="btn btn-primary btn-lg"
			>
				{$t("new_game.next")}
				<span aria-hidden="true">→</span>
			</button>
		</div>
	</div>
{/if}

<style>
.lobby {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

/* ── Team card ──────────────────────────────────────────────────────── */
.team-card {
	--team: var(--color-home);
	--on-team: var(--color-on-home);
	display: flex;
	flex-direction: column;
	gap: 10px;
	min-width: 0;
	padding: 14px 0 8px;
}

.team-away {
	--team: var(--color-away);
	--on-team: var(--color-on-away);
}

.team-head {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 0 14px;
}

.team-title {
	flex: 1;
	min-width: 0;
	margin: 0;
}

.team-count {
	flex-shrink: 0;
	color: var(--color-muted);
	font-size: 12px;
	font-variant-numeric: tabular-nums;
}

.team-dot {
	display: none;
	width: 12px;
	height: 12px;
	flex-shrink: 0;
	border-radius: 999px;
	background: var(--team);
}

/* ── Hint + actions ─────────────────────────────────────────────────── */
.center-hint {
	margin: 0;
	color: var(--color-on-page);
	text-shadow: var(--on-page-shadow);
	font-size: 14px;
	text-align: center;
}

.actions {
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
	gap: 10px;
	margin-top: 4px;
}

/* ── Design B: sticker cards with a team dot ────────────────────────── */
:global([data-variant="b"]) .team-card {
	padding-top: 16px;
}

:global([data-variant="b"]) .team-dot {
	display: inline-block;
}

:global([data-variant="b"]) .team-title {
	flex: 0 1 auto;
	font-size: 20px;
}

:global([data-variant="b"]) .team-count {
	margin-left: auto;
	padding: 3px 10px;
	border-radius: 999px;
	background: var(--color-win-soft);
	color: var(--color-win);
	font-weight: 700;
}

:global([data-variant="b"]) .center-hint {
	align-self: center;
	padding: 7px 14px;
	border-radius: 999px;
	background: var(--color-surface);
	color: var(--color-ink);
	text-shadow: none;
	font-size: 13px;
	font-weight: 700;
	box-shadow: var(--shadow-control);
}

/* ── Desktop: home and away side by side ────────────────────────────── */
@media (min-width: 1024px) {
	.lobby {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-areas:
			"hint hint"
			"home away"
			"actions actions";
		gap: 16px 20px;
	}

	.team-home {
		grid-area: home;
	}

	.team-away {
		grid-area: away;
	}

	.center-hint {
		grid-area: hint;
	}

	:global([data-variant="b"]) .center-hint {
		justify-self: center;
	}

	.actions {
		grid-area: actions;
		justify-self: end;
		width: min(100%, 28rem);
	}
}
</style>
