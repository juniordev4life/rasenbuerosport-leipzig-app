<script>
import { getTranslate } from "@tolgee/svelte";
import LobbyAvatarStrip from "#lib/components/games/LobbyAvatarStrip.svelte";
import WinChanceBar from "#lib/components/games/WinChanceBar.svelte";
import PlayerAvatar from "#lib/components/ui/PlayerAvatar.svelte";
import { loadOdds } from "#lib/services/odds.services.js";
import {
	drawRandomSides,
	LOBBY_MAX_PARTICIPANTS,
	lineupSizes,
	POOL_GUEST_IDS,
} from "#lib/utils/randomLineup.utils.js";

/**
 * The lobby's "Zufall" mode: players only say who is in, then a draw
 * splits them into home and away. Three states, all derived from the
 * bound arrays so "back" from the poster step lands on the result:
 * - picking: `homePlayers`/`awayPlayers` are empty;
 * - drawing: a short shuffle (skipped with reduced motion);
 * - result: the sides are filled.
 *
 * @type {{
 *   players: Array<{ id: string, username: string, avatar_url?: string|null }>,
 *   participants: string[],
 *   homePlayers: string[],
 *   awayPlayers: string[],
 *   onNext: () => void,
 *   onCancel: () => void,
 *   onAdjust: () => void,
 * }}
 */
let {
	players = [],
	participants = $bindable([]),
	homePlayers = $bindable([]),
	awayPlayers = $bindable([]),
	onNext,
	onCancel,
	onAdjust,
} = $props();

const { t } = getTranslate();
const uid = $props.id();

/** How long the shuffle shows before the result, unless motion is reduced. */
const DRAW_DELAY_MS = 600;

let drawing = $state(false);
let drawTimer = null;

$effect(() => () => clearTimeout(drawTimer));

const count = $derived(participants.length);
const sizes = $derived(lineupSizes(count));
const isFull = $derived(count >= LOBBY_MAX_PARTICIPANTS);
const hasResult = $derived(homePlayers.length > 0 && awayPlayers.length > 0);

const guests = $derived(
	POOL_GUEST_IDS.map((id, i) => ({
		id,
		name: $t("new_game.lobby.random.guest_n", { n: i + 1 }),
		avatarUrl: null,
		guest: true,
	})),
);

const tiles = $derived(
	[
		...players.map((p) => ({
			id: p.id,
			name: p.username,
			avatarUrl: p.avatar_url ?? null,
			guest: false,
		})),
		...guests,
	].map((tile) => {
		const pressed = participants.includes(tile.id);
		return { ...tile, pressed, disabled: !pressed && isFull };
	}),
);

const formatHint = $derived(
	!sizes
		? $t("new_game.lobby.random.hint_min")
		: isFull
			? $t("new_game.lobby.random.hint_full")
			: sizes.big !== sizes.small
				? $t("new_game.lobby.random.hint_odd")
				: $t("new_game.lobby.random.hint_even"),
);

/**
 * Display data for one id on a side: players by their username, guests
 * as the plain "Gast" label the later wizard steps use too.
 *
 * @param {string} id
 * @returns {{ id: string, name: string, avatarUrl: string|null, guest: boolean }}
 */
function sideMember(id) {
	if (id.startsWith("__guest__")) {
		return { id, name: $t("new_game.guest"), avatarUrl: null, guest: true };
	}
	const player = players.find((p) => p.id === id);
	return {
		id,
		name: player?.username ?? id,
		avatarUrl: player?.avatar_url ?? null,
		guest: false,
	};
}

/** Win chance of the drawn sides (null: unrated, loading or API down). */
let odds = $state(null);

$effect(() => {
	odds = null;
	if (!hasResult || drawing) return;
	return loadOdds(homePlayers, awayPlayers, (o) => (odds = o));
});

const homeMembers = $derived(homePlayers.map(sideMember));
const awayMembers = $derived(awayPlayers.map(sideMember));
const announcement = $derived(
	hasResult
		? $t("new_game.lobby.random.announce", {
				home: homeMembers.map((m) => m.name).join(", "),
				away: awayMembers.map((m) => m.name).join(", "),
			})
		: "",
);

function toggleParticipant(id) {
	participants = participants.includes(id)
		? participants.filter((p) => p !== id)
		: [...participants, id];
}

function prefersReducedMotion() {
	return (
		window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
	);
}

/** Draw (or re-draw) the sides; a re-draw always differs from the one shown. */
function draw() {
	const result = drawRandomSides(participants, { previousHome: homePlayers });
	if (!result) return;
	const apply = () => {
		drawing = false;
		homePlayers = result.home;
		awayPlayers = result.away;
	};
	clearTimeout(drawTimer);
	if (prefersReducedMotion()) {
		apply();
		return;
	}
	drawing = true;
	drawTimer = setTimeout(apply, DRAW_DELAY_MS);
}

function backToPool() {
	homePlayers = [];
	awayPlayers = [];
}
</script>

{#snippet diceIcon()}
	<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<rect x="3" y="3" width="18" height="18" rx="3" />
		<circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
		<circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" />
		<circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
		<circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
	</svg>
{/snippet}

{#snippet side(sideName, members)}
	<div class="side side-{sideName}" data-testid="random-{sideName}">
		<span class="side-label">
			<span class="side-dot" aria-hidden="true"></span>
			{sideName === "home" ? $t("new_game.home") : $t("new_game.away")}
		</span>
		<ul class="side-members">
			{#each members as member (member.id)}
				<li class="member" class:guest={member.guest}>
					<PlayerAvatar player={{ id: member.id, name: member.name, avatarUrl: member.avatarUrl }} size={48} />
					<span class="member-name">{member.name}</span>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<div class="random-lineup">
	<p class="sr-only" role="status" aria-live="polite">{announcement}</p>

	{#if drawing}
		<div class="card drawing" role="status">
			<div class="drawing-avatars" aria-hidden="true">
				{#each participants as id, i (id)}
					{@const member = sideMember(id)}
					<span class="shuffle" style:animation-delay="{(i % 4) * 90}ms">
						<PlayerAvatar player={{ id, name: member.name, avatarUrl: member.avatarUrl }} size={44} />
					</span>
				{/each}
			</div>
			<p class="drawing-label">{$t("new_game.lobby.random.drawing")}</p>
		</div>
	{:else if hasResult}
		<section class="card draw-result" aria-labelledby="{uid}-result">
			<header class="card-head">
				<h2 id="{uid}-result" class="section-title card-title">{$t("new_game.lobby.random.result_title")}</h2>
				<span class="chip chip-navy">
					{$t("new_game.lobby.random.versus", { home: homePlayers.length, away: awayPlayers.length })}
				</span>
			</header>

			<div class="sides">
				{@render side("home", homeMembers)}
				<span class="versus" aria-hidden="true">{$t("new_game.random_vs")}</span>
				{@render side("away", awayMembers)}
			</div>

			{#if odds}
				<div class="odds-wrap">
					<WinChanceBar
						{odds}
						homeNames={homeMembers.filter((m) => !m.guest).map((m) => m.name)}
						awayNames={awayMembers.filter((m) => !m.guest).map((m) => m.name)}
					/>
				</div>
			{/if}

			<div class="result-actions">
				<button type="button" onclick={draw} class="btn btn-secondary">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
						<path d="M21 3v5h-5" />
					</svg>
					{$t("new_game.lobby.random.redraw")}
				</button>
				<button type="button" onclick={onAdjust} class="btn btn-ghost adjust">
					{$t("new_game.lobby.random.adjust")}
				</button>
			</div>
		</section>

		<div class="actions">
			<button type="button" onclick={backToPool} class="btn btn-secondary btn-lg">
				{$t("new_game.lobby.random.back_to_pool")}
			</button>
			<button type="button" onclick={onNext} data-onboarding="lobby-next" class="btn btn-primary btn-lg">
				{$t("new_game.next")}
				<span aria-hidden="true">→</span>
			</button>
		</div>
	{:else}
		<section class="card pool" aria-labelledby="{uid}-pool">
			<header class="card-head">
				<h2 id="{uid}-pool" class="section-title card-title">{$t("new_game.lobby.random.pool_title")}</h2>
				<span class="pool-count">{$t("new_game.lobby.random.count", { count })}</span>
			</header>
			<LobbyAvatarStrip {tiles} onToggle={toggleParticipant} onboardingId="lobby-pool" />
		</section>

		<div class="card format">
			<span class="num format-num">{sizes ? `${sizes.big}:${sizes.small}` : "–"}</span>
			<div class="format-text">
				<span class="format-title">
					{sizes
						? $t("new_game.lobby.random.format_title", { count, big: sizes.big, small: sizes.small })
						: $t("new_game.lobby.random.format_empty")}
				</span>
				<span class="format-hint">{formatHint}</span>
			</div>
		</div>

		<div class="actions">
			<button type="button" onclick={onCancel} class="btn btn-secondary btn-lg">
				{$t("new_game.cancel")}
			</button>
			<button type="button" onclick={draw} disabled={!sizes} class="btn btn-primary btn-lg">
				{@render diceIcon()}
				{$t("new_game.lobby.random.draw")}
			</button>
		</div>
	{/if}
</div>

<style>
.random-lineup {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.card-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 0 14px;
}

.card-title {
	margin: 0;
}

.pool {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 14px 0 8px;
}

.pool-count {
	flex-shrink: 0;
	color: var(--color-muted);
	font-size: 12px;
	font-variant-numeric: tabular-nums;
}

/* ── Format preview ─────────────────────────────────────────────────── */
.format {
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 14px;
}

.format-num {
	min-width: 64px;
	font-size: 34px;
	line-height: 1;
	text-align: center;
}

.format-text {
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
}

.format-title {
	font-family: var(--font-label);
	font-weight: var(--label-weight);
	font-size: 15px;
	letter-spacing: var(--label-tracking);
	text-transform: var(--label-case);
}

.format-hint {
	color: var(--color-muted);
	font-size: 13px;
	line-height: 1.35;
}

/* ── Drawing ────────────────────────────────────────────────────────── */
.drawing {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 18px;
	padding: 40px 16px;
}

.drawing-avatars {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 10px;
}

.shuffle {
	display: inline-flex;
	animation: lobby-shuffle 420ms ease-in-out infinite;
}

@keyframes lobby-shuffle {
	25% {
		transform: translateY(-10px) rotate(-6deg);
	}
	75% {
		transform: translateY(6px) rotate(5deg);
	}
}

.drawing-label {
	margin: 0;
	font-family: var(--font-label);
	font-weight: var(--label-weight);
	font-size: 17px;
	letter-spacing: var(--label-tracking);
	text-transform: var(--label-case);
}

/* ── Result ─────────────────────────────────────────────────────────── */
.draw-result {
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 14px 0;
	animation: lobby-reveal 320ms ease-out both;
}

@keyframes lobby-reveal {
	from {
		opacity: 0;
		transform: translateY(8px);
	}
}

.sides {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 0 14px;
}

.side {
	--team: var(--color-home);
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 12px;
	border-radius: var(--radius-tile);
	background: var(--color-sunken);
	box-shadow: inset 4px 0 0 var(--team);
}

.side-away {
	--team: var(--color-away);
}

.side-label {
	display: flex;
	align-items: center;
	gap: 8px;
	font-family: var(--font-label);
	font-weight: var(--label-weight);
	font-size: 15px;
	letter-spacing: var(--label-tracking);
	text-transform: var(--label-case);
}

.side-dot {
	width: 12px;
	height: 12px;
	border-radius: var(--radius-badge);
	background: var(--team);
}

.side-members {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.member {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 5px;
	width: 60px;
}

.member.guest :global(.avatar) {
	--avatar-bg: var(--color-muted);
	--avatar-fg: var(--color-surface);
}

.member-name {
	max-width: 100%;
	overflow: hidden;
	font-size: 13px;
	font-weight: 700;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.versus {
	align-self: center;
	color: var(--color-muted);
	font-family: var(--font-num);
	font-size: 22px;
}

.result-actions {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 10px;
	padding: 0 14px;
}

/* The bar is a card of its own; inside the result card it becomes a tile. */
.odds-wrap {
	padding: 0 14px;
}

.odds-wrap :global(.odds) {
	background: var(--color-sunken);
	box-shadow: none;
}

.adjust {
	text-decoration: underline;
	text-underline-offset: 3px;
}

.actions {
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
	gap: 10px;
	margin-top: 4px;
}

@media (prefers-reduced-motion: reduce) {
	.shuffle,
	.draw-result {
		animation: none;
	}
}

/* ── Design B: rounded sides, a pill for the versus mark ────────────── */
:global([data-variant="b"]) .side {
	border-radius: 14px;
	box-shadow: none;
}

:global([data-variant="b"]) .side-label {
	font-family: var(--font-sans);
}

:global([data-variant="b"]) .side-dot {
	border-radius: 999px;
}

:global([data-variant="b"]) .side :global(.avatar) {
	box-shadow:
		0 0 0 2px var(--color-surface),
		0 0 0 5px var(--team);
}

:global([data-variant="b"]) .versus {
	padding: 4px 14px;
	border-radius: 999px;
	background: var(--color-score);
	color: var(--color-on-score);
	font-family: var(--font-cond);
	font-weight: 800;
	font-size: 16px;
}

/* ── Desktop: home and away side by side ────────────────────────────── */
@media (min-width: 1024px) {
	.sides {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 16px;
	}

	.side {
		align-self: stretch;
	}

	.result-actions {
		align-self: center;
		width: min(100%, 28rem);
	}

	.actions {
		align-self: flex-end;
		width: min(100%, 28rem);
	}
}
</style>
