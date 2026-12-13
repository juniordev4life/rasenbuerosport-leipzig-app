<script>
import { getTranslate } from "@tolgee/svelte";
import JokerIcon from "#lib/components/icons/JokerIcon.svelte";
import PlayerAvatar from "#lib/components/ui/PlayerAvatar.svelte";
import {
	formatElo,
	jokerOffer,
	realPlayerIds,
} from "#lib/utils/joker.utils.js";

/**
 * The underdog joker on the match poster. Only the underdog side decides
 * (the favourite cannot decline). States: the offer (with the ELO
 * preview and each player's remaining jokers), the draw flow ("who
 * draws?", then the partner confirms with "Bin dabei"; a single underdog
 * player is done after one tap), the drawn banner with "Zurücknehmen",
 * and a grey used-up card when nobody on the side has a joker left.
 * The whole card sits in an `aria-live="polite"` region, so every state
 * change is announced.
 *
 * `joker` is `{ side, playerId }` or null; the parent owns the lifecycle
 * (clears it when the lineup changes, sends it with the game).
 *
 * @type {{
 *   odds: object,
 *   homePlayers: string[],
 *   awayPlayers: string[],
 *   allPlayers: Array<{ id: string, username: string, avatar_url?: string|null }>,
 *   joker?: { side: "home"|"away", playerId: string }|null,
 * }}
 */
let {
	odds,
	homePlayers = [],
	awayPlayers = [],
	allPlayers = [],
	joker = $bindable(null),
} = $props();

const { t } = getTranslate();
const uid = $props.id();

/** @type {"offer"|"who"|"confirm"} */
let phase = $state("offer");
let drawerId = $state(null);

// A new odds answer means a new lineup: drop a half-finished draw.
$effect(() => {
	odds;
	phase = "offer";
	drawerId = null;
});

const offer = $derived(jokerOffer(odds, homePlayers, awayPlayers));
const underdogIds = $derived(
	offer?.side === "home" ? homePlayers : awayPlayers,
);
const opponentIds = $derived(
	offer?.side === "home" ? awayPlayers : homePlayers,
);

/** @param {string} id */
function nameOf(id) {
	if (id.startsWith("__guest__")) return $t("new_game.guest");
	return allPlayers.find((p) => p.id === id)?.username ?? "?";
}

/** @param {string} id */
function playerOf(id) {
	return allPlayers.find((p) => p.id === id) ?? { id, username: nameOf(id) };
}

const underdogNames = $derived(
	offer ? realPlayerIds(underdogIds).map(nameOf).join(" & ") : "",
);
const drawn = $derived(
	offer && joker?.side === offer.side
		? offer.candidates.find((c) => c.id === joker.playerId)
		: null,
);
const partner = $derived(
	drawn ? offer.candidates.find((c) => c.id !== drawn.id) : null,
);
const confirmPartner = $derived(
	offer?.candidates.find((c) => c.id !== drawerId) ?? null,
);
const preview = $derived(offer?.preview ?? null);

function reset() {
	phase = "offer";
	drawerId = null;
}

/** @param {string} id */
function draw(id) {
	joker = { side: offer.side, playerId: id };
	reset();
}

function startDraw() {
	if (offer.candidates.length === 1) draw(offer.candidates[0].id);
	else phase = "who";
}

/** @param {string} id */
function pickDrawer(id) {
	drawerId = id;
	phase = "confirm";
}

function undo() {
	joker = null;
	reset();
}
</script>

{#snippet pips(remaining, max)}
	<span class="pips" aria-hidden="true">
		{#each Array.from({ length: max }, (_, i) => i) as i (i)}
			<span class="pip" class:full={i < remaining}></span>
		{/each}
	</span>
{/snippet}

{#if offer}
	<div class="joker-live" aria-live="polite" data-testid="joker-card">
		{#if drawn}
			<section class="card joker-card drawn" aria-labelledby="{uid}-title">
				<header class="head">
					<span class="icon"><JokerIcon size={26} /></span>
					<h2 id="{uid}-title" class="title">{$t("new_game.joker.drawn_title")}</h2>
				</header>
				<p class="text">
					{$t(
						partner ? "new_game.joker.drawn_text_many" : "new_game.joker.drawn_text_one",
						{
							names: partner
								? `${nameOf(drawn.id)} & ${nameOf(partner.id)}`
								: nameOf(drawn.id),
							opponents: opponentIds.map(nameOf).join(" & "),
						},
					)}
				</p>
				{#if preview}
					<p class="text muted">
						{$t("new_game.joker.drawn_stats", {
							win: formatElo(preview.winWithJoker),
							loss: formatElo(preview.lossWithJoker),
						})}
						·
						{$t("new_game.joker.drawn_left", {
							name: nameOf(drawn.id),
							left: Math.max(drawn.remaining - 1, 0),
						})}
					</p>
				{/if}
				<button type="button" class="btn btn-secondary undo" onclick={undo}>
					{$t("new_game.joker.undo")}
				</button>
			</section>
		{:else if offer.usedUp}
			<section class="card joker-card used-up" aria-labelledby="{uid}-title">
				<header class="head">
					<span class="icon muted-icon"><JokerIcon size={20} /></span>
					<div class="head-text">
						<h2 id="{uid}-title" class="title small">{$t("new_game.joker.used_up_title")}</h2>
						<p class="sub">{$t("new_game.joker.used_up_hint", { names: underdogNames })}</p>
					</div>
				</header>
			</section>
		{:else}
			<section class="card joker-card" aria-labelledby="{uid}-title">
				<header class="head">
					<span class="icon"><JokerIcon size={20} /></span>
					<div class="head-text">
						<h2 id="{uid}-title" class="title">{$t("new_game.joker.title")}</h2>
						<p class="sub">
							{$t("new_game.joker.subtitle", {
								names: underdogNames,
								percent: Math.round(offer.chance * 100),
							})}
						</p>
					</div>
				</header>

				<p class="text">{$t("new_game.joker.explain")}</p>

				{#if preview}
					<div class="preview">
						<div class="tile win">
							<span class="tile-label">{$t("new_game.joker.preview_win")}</span>
							<span class="tile-value">
								{formatElo(preview.winWithJoker)}
								<span class="instead">{$t("new_game.joker.preview_instead", { value: formatElo(preview.win) })}</span>
							</span>
						</div>
						<div class="tile loss">
							<span class="tile-label">{$t("new_game.joker.preview_loss")}</span>
							<span class="tile-value">
								{formatElo(preview.lossWithJoker)}
								<span class="instead">{$t("new_game.joker.preview_instead", { value: formatElo(preview.loss) })}</span>
							</span>
						</div>
					</div>
				{/if}

				<ul class="wallet">
					{#each offer.candidates as c (c.id)}
						<li class="wallet-row">
							<PlayerAvatar player={playerOf(c.id)} size={32} />
							<span class="wallet-name">{nameOf(c.id)}</span>
							{@render pips(c.remaining, offer.weeklyLimit)}
							<span class="wallet-left">
								{$t("new_game.joker.remaining", { left: c.remaining, max: offer.weeklyLimit })}
							</span>
						</li>
					{/each}
				</ul>

				{#if phase === "offer"}
					<button type="button" class="btn btn-primary btn-lg" onclick={startDraw}>
						<JokerIcon size={18} />
						{$t("new_game.joker.draw")}
					</button>
				{:else if phase === "who"}
					<div class="pop" role="group" aria-labelledby="{uid}-who">
						<h3 id="{uid}-who" class="pop-title">{$t("new_game.joker.who_title")}</h3>
						<p class="pop-hint">{$t("new_game.joker.who_hint")}</p>
						<div class="pop-actions">
							{#each offer.candidates as c (c.id)}
								<button
									type="button"
									class="btn btn-secondary"
									disabled={c.remaining <= 0}
									onclick={() => pickDrawer(c.id)}
								>
									{$t(c.remaining > 0 ? "new_game.joker.who_option" : "new_game.joker.who_option_none", {
										name: nameOf(c.id),
										left: c.remaining,
									})}
								</button>
							{/each}
						</div>
						<button type="button" class="btn btn-ghost" onclick={reset}>
							{$t("new_game.cancel")}
						</button>
					</div>
				{:else if phase === "confirm" && confirmPartner}
					<div class="pop" role="group" aria-labelledby="{uid}-confirm">
						<h3 id="{uid}-confirm" class="pop-title">
							{$t("new_game.joker.confirm_title", { name: nameOf(confirmPartner.id) })}
						</h3>
						<p class="pop-hint">
							{$t("new_game.joker.confirm_hint", { drawer: nameOf(drawerId) })}
						</p>
						<div class="pop-actions">
							<button type="button" class="btn btn-secondary" onclick={reset}>
								{$t("new_game.joker.confirm_no")}
							</button>
							<button type="button" class="btn btn-primary" onclick={() => draw(drawerId)}>
								{$t("new_game.joker.confirm_yes")}
							</button>
						</div>
					</div>
				{/if}
			</section>
		{/if}
	</div>
{/if}

<style>
.joker-card {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 16px;
	box-shadow: inset 0 0 0 2px var(--color-gold), var(--shadow-card);
}

.joker-card.used-up {
	background: var(--color-sunken);
	box-shadow: inset 0 0 0 1px var(--color-line);
}

.joker-card.drawn {
	background: var(--color-gold-soft);
}

.head {
	display: flex;
	align-items: center;
	gap: 10px;
}

.head-text {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 36px;
	height: 36px;
	flex-shrink: 0;
	border-radius: var(--radius-tile);
	background: var(--color-gold);
	color: var(--color-on-gold);
}

.icon.muted-icon {
	background: var(--color-line);
	color: var(--color-muted);
}

.title {
	margin: 0;
	font-family: var(--font-cond);
	font-size: 19px;
	font-weight: 700;
	letter-spacing: 0.02em;
	text-transform: uppercase;
}

.title.small {
	font-size: 16px;
}

.sub,
.muted {
	margin: 0;
	color: var(--color-muted);
	font-size: 13px;
}

.text {
	margin: 0;
	font-size: 14px;
	line-height: 1.4;
}

.preview {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 8px;
}

.tile {
	display: flex;
	flex-direction: column;
	gap: 2px;
	padding: 10px;
	border-radius: var(--radius-tile);
}

.tile.win {
	background: var(--color-win-soft);
}

.tile.loss {
	background: var(--color-loss-soft);
}

.tile-label {
	color: var(--color-muted);
	font-size: 12px;
	font-weight: 700;
}

.tile-value {
	font-family: var(--font-cond);
	font-size: 22px;
	font-weight: 700;
	line-height: 1;
}

.instead {
	color: var(--color-muted);
	font-size: 14px;
}

.wallet {
	display: flex;
	flex-direction: column;
	gap: 6px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.wallet-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	font-size: 14px;
}

.wallet-name {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	font-weight: 700;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.pips {
	display: inline-flex;
	gap: 4px;
}

.pip {
	width: 12px;
	height: 16px;
	border-radius: 2px;
	box-shadow: inset 0 0 0 2px var(--color-gold);
}

.pip.full {
	background: var(--color-gold);
}

.wallet-left {
	color: var(--color-muted);
	font-size: 12px;
}

.pop {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 12px;
	border-radius: var(--radius-tile);
	background: var(--color-gold-soft);
}

.pop-title {
	margin: 0;
	font-size: 16px;
	font-weight: 700;
}

.pop-hint {
	margin: 0;
	font-size: 13px;
}

.pop-actions {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
	gap: 8px;
}

.undo {
	align-self: flex-start;
}
</style>
