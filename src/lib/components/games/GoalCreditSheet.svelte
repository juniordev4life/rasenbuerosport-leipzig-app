<script>
import { getTranslate } from "@tolgee/svelte";
import { untrack } from "svelte";
import CheckIcon from "#lib/components/icons/CheckIcon.svelte";
import Button from "#lib/components/ui/Button.svelte";
import Sheet from "#lib/components/ui/Sheet.svelte";

/**
 * "Tor bearbeiten": who scored and who assisted one goal of a saved game.
 * Lists only the players of the scoring side; the assist list leaves out
 * the chosen scorer and offers "Keine Vorlage". Saving needs a scorer.
 * `onSave` does the request and throws on failure, which keeps the sheet
 * open with an error line.
 *
 * @type {{
 *   goal: { index: number, home: number, away: number, scoredBy: string|null, assistBy: string|null },
 *   players: Array<{ player_id: string, username: string }>,
 *   onSave: (scorer: string, assist: string|null) => Promise<void>,
 *   onClose: () => void,
 * }}
 */
let { goal, players = [], onSave, onClose } = $props();

const { t } = getTranslate();

// Seeded once from the goal; the page creates a new sheet for every goal.
let scorer = $state(untrack(() => goal.scoredBy));
let assist = $state(untrack(() => goal.assistBy));
let saving = $state(false);
let failed = $state(false);

const unchanged = $derived(
	scorer === goal.scoredBy && assist === goal.assistBy,
);
const assistOptions = $derived(players.filter((p) => p.player_id !== scorer));

function pickScorer(id) {
	scorer = id;
	if (assist === id) assist = null;
}

async function save() {
	saving = true;
	failed = false;
	try {
		await onSave(scorer, assist);
	} catch {
		failed = true;
		saving = false;
	}
}
</script>

{#snippet option(label, selected, onclick)}
	<button type="button" class="option" class:selected aria-pressed={selected} {onclick}>
		<span class="min-w-0">{label}</span>
		{#if selected}
			<CheckIcon size={18} />
		{/if}
	</button>
{/snippet}

<Sheet title={$t("game_detail.goal_credit.title", { score: `${goal.home}:${goal.away}` })} {onClose} size="sm">
	<div class="flex flex-col gap-4">
		<fieldset class="group">
			<legend class="label">{$t("game_detail.goal_credit.scorer")}</legend>
			{#each players as p (p.player_id)}
				{@render option(p.username, scorer === p.player_id, () => pickScorer(p.player_id))}
			{/each}
		</fieldset>

		<fieldset class="group">
			<legend class="label">{$t("game_detail.goal_credit.assist")}</legend>
			{#each assistOptions as p (p.player_id)}
				{@render option(p.username, assist === p.player_id, () => (assist = p.player_id))}
			{/each}
			{@render option($t("game_detail.goal_credit.no_assist"), !assist, () => (assist = null))}
		</fieldset>

		{#if failed}
			<p class="error" role="alert">{$t("game_detail.goal_credit.error")}</p>
		{/if}

		<div class="grid grid-cols-2 gap-2">
			<Button variant="secondary" onclick={onClose}>{$t("game_detail.goal_credit.cancel")}</Button>
			<Button loading={saving} disabled={!scorer || unchanged} onclick={save}>
				{$t("game_detail.goal_credit.save")}
			</Button>
		</div>
	</div>
</Sheet>

<style>
.group {
	display: flex;
	flex-direction: column;
	margin: 0;
	padding: 0;
	border: 0;
}

.group legend {
	margin-bottom: 4px;
	padding: 0;
	color: var(--color-muted);
}

.option {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	width: 100%;
	min-height: 52px;
	padding: 0 4px;
	border: 0;
	border-bottom: 1px solid var(--color-line);
	background: transparent;
	color: var(--color-ink);
	font-family: var(--font-sans);
	font-size: 16px;
	font-weight: 500;
	text-align: left;
	cursor: pointer;
}

.option:last-child {
	border-bottom: 0;
}

.option:hover {
	background: var(--color-sunken);
}

.option.selected {
	color: var(--color-brand);
	font-weight: 700;
}

.error {
	margin: 0;
	color: var(--color-loss);
	font-size: 14px;
}

/* Design B: rounded tiles, the chosen option navy (as FilterSheet). */
:global([data-variant="b"]) .group {
	gap: 6px;
}

:global([data-variant="b"]) .option {
	padding: 0 16px;
	border-bottom: 0;
	border-radius: var(--radius-tile);
	background: var(--color-sunken);
}

:global([data-variant="b"]) .option:hover {
	background: var(--color-line);
}

:global([data-variant="b"]) .option.selected {
	background: var(--color-navy);
	color: var(--color-on-navy);
}
</style>
