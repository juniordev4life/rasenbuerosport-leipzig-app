<script>
import { getTranslate } from "@tolgee/svelte";
import { chancePercent } from "#lib/utils/joker.utils.js";

/**
 * "Siegchance": a split bar home | away with both percentages as text
 * and a line underneath that names the underdog (or calls the game
 * balanced). The bar itself is a `role="img"` with a spoken label; the
 * numbers and side names are real text, so colour is never the only cue.
 * Design A: flat red / navy segments. Design B: rounded segments.
 *
 * @type {{
 *   odds: { chance: { home: number, away: number }, joker?: { side: "home"|"away"|null }|null },
 *   homeNames?: string[],
 *   awayNames?: string[],
 *   class?: string,
 * }}
 */
let { odds, homeNames = [], awayNames = [], class: className = "" } = $props();

const { t } = getTranslate();
const uid = $props.id();

const pct = $derived(chancePercent(odds.chance));
const barLabel = $derived(
	$t("new_game.odds.bar_label", { home: pct.home, away: pct.away }),
);

const underdogSide = $derived(odds.joker?.side ?? null);
const underdogNames = $derived(
	underdogSide === "home"
		? homeNames
		: underdogSide === "away"
			? awayNames
			: [],
);
const hint = $derived(
	underdogSide && underdogNames.length > 0
		? $t(
				underdogNames.length === 1
					? "new_game.odds.underdog_one"
					: "new_game.odds.underdog_many",
				{ names: underdogNames.join(" & ") },
			)
		: $t("new_game.odds.balanced"),
);
</script>

<section class="card odds {className}" aria-labelledby="{uid}-title" data-testid="win-chance">
	<header class="head">
		<h2 id="{uid}-title" class="title">{$t("new_game.odds.title")}</h2>
		<span class="source">{$t("new_game.odds.source")}</span>
	</header>

	<div class="numbers">
		<span class="side home">
			<span class="side-label">{$t("new_game.home")}</span>
			<span class="pct">{pct.home} %</span>
		</span>
		<span class="side away">
			<span class="side-label">{$t("new_game.away")}</span>
			<span class="pct">{pct.away} %</span>
		</span>
	</div>

	<div class="bar" role="img" aria-label={barLabel}>
		<span class="seg seg-home" style:width="{pct.home}%"></span>
		<span class="seg seg-away"></span>
	</div>

	<p class="hint">{hint}</p>
</section>

<style>
.odds {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 14px 16px;
}

.head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 8px;
}

.title {
	margin: 0;
	color: var(--color-brand);
	font-family: var(--font-cond);
	font-size: 17px;
	font-weight: 700;
	letter-spacing: 0.02em;
	text-transform: uppercase;
}

.source {
	color: var(--color-muted);
	font-size: 12px;
}

.numbers {
	display: flex;
	justify-content: space-between;
	font-family: var(--font-cond);
	font-weight: 700;
}

.side {
	display: flex;
	flex-direction: column;
}

.side.away {
	align-items: flex-end;
}

.side-label {
	font-size: 12px;
	letter-spacing: 0.03em;
	text-transform: uppercase;
}

.home .side-label {
	color: var(--color-home);
}

.away .side-label {
	color: var(--color-away);
}

.pct {
	font-size: 28px;
	line-height: 1;
	font-variant-numeric: tabular-nums;
}

.bar {
	display: flex;
	gap: 3px;
	height: 12px;
}

.seg {
	border-radius: var(--radius-bar);
}

.seg-home {
	background: var(--color-home);
}

.seg-away {
	flex: 1;
	background: var(--color-away);
}

.hint {
	margin: 0;
	font-size: 14px;
	line-height: 1.35;
}
</style>
