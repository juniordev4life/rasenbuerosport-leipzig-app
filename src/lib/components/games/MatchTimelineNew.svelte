<script>
import { getTranslate } from "@tolgee/svelte";
import ClockIcon from "#lib/components/icons/ClockIcon.svelte";
import Section from "#lib/components/ui/Section.svelte";
import { openGoalCount } from "#lib/utils/goalCredit.utils.js";

/**
 * "Spielverlauf": the goals on a centred time axis, newest first —
 * Abpfiff on top, Anpfiff at the bottom. Each goal puts its minute on
 * the axis in the scoring side's colour (home red, away navy) and the
 * score after the goal, the scorer and the assist on that side's half,
 * so the side never depends on colour alone.
 *
 * The component takes the raw `score_timeline` from the API and the
 * `game_players` list so it can resolve player_id → username.
 *
 * With `editable` (goals the signed-in player may correct, from
 * `editableGoals` in goalCredit.utils.js) each of those goals gets an
 * edit button that calls `onEditGoal` with its timeline index, and a
 * hint above the axis counts the goals that still have no scorer.
 *
 * @type {{
 *   timeline: Array<object>,
 *   gamePlayers: Array<object>,
 *   currentUserId: string|null,
 *   editable?: Map<number, object>|null,
 *   onEditGoal?: (index: number) => void,
 *   class?: string,
 * }}
 */
let {
	timeline = [],
	gamePlayers = [],
	currentUserId = null,
	editable = null,
	onEditGoal,
	class: className = "",
} = $props();

const { t } = getTranslate();

const events = $derived.by(() => {
	if (!Array.isArray(timeline)) return [];
	const rows = [];
	let prevHome = 0;
	let prevAway = 0;
	let prevPeriod = null;
	for (const [index, e] of timeline.entries()) {
		if (
			!e ||
			(e.event_type &&
				e.event_type !== "goal" &&
				e.home == null &&
				e.away == null)
		) {
			continue;
		}
		// The shootout keeps its own count from 0, so the running baseline
		// resets when it starts — without this, a 1:1 going into a 1:0
		// first penalty would look like the home count went DOWN and the
		// entry would be silently dropped. Extra time keeps counting on
		// from regular time, so it must not reset.
		if (e.period === "penalty" && prevPeriod && prevPeriod !== "penalty") {
			prevHome = 0;
			prevAway = 0;
		}
		const homeChanged = (e.home ?? prevHome) > prevHome;
		const awayChanged = (e.away ?? prevAway) > prevAway;
		const scored = homeChanged || awayChanged;
		// Prefer the goal's own `team`, as editableGoals and the API do, so a
		// row and its edit sheet always name the same side.
		const tagged = e.team === "home" || e.team === "away" ? e.team : null;
		const side = !scored ? null : (tagged ?? (homeChanged ? "home" : "away"));
		if (side) {
			rows.push({
				index,
				side,
				home: e.home,
				away: e.away,
				scoredBy: e.scored_by ?? null,
				assistBy: e.assist_by ?? null,
				minute: formatMinute(e),
				period: e.period,
			});
		}
		prevHome = e.home ?? prevHome;
		prevAway = e.away ?? prevAway;
		prevPeriod = e.period ?? prevPeriod;
	}
	return rows.reverse();
});

function formatMinute(entry) {
	if (entry.minute == null) return "";
	const m = entry.minute;
	const s = entry.stoppage ?? 0;
	return s > 0 ? `${m}+${s}'` : `${m}'`;
}

function nameFor(playerId) {
	if (!playerId) return null;
	const gp = gamePlayers.find((p) => p.player_id === playerId);
	return gp?.profiles?.username ?? null;
}

const openCount = $derived(editable ? openGoalCount(editable) : 0);

function isCurrentUser(playerId) {
	return Boolean(currentUserId) && playerId === currentUserId;
}
</script>

<Section title={$t("game_detail.section.timeline")} class={className}>
	{#snippet icon()}<ClockIcon size={22} strokeWidth={2} />{/snippet}
	<div class="card timeline">
		{#if openCount > 0}
			<p class="tile open-hint" role="status">{$t("game_detail.goal_credit.open_hint", { count: openCount })}</p>
		{/if}
		<p class="label anchor">{$t("game_detail.timeline.fulltime")}</p>
		{#if events.length === 0}
			<p class="empty">{$t("game_detail.timeline.empty")}</p>
		{:else}
			<ol class="events">
				{#each events as evt (evt.index)}
					{@const scorerName = nameFor(evt.scoredBy)}
					{@const assistName = nameFor(evt.assistBy)}
					{@const canEdit = Boolean(onEditGoal && editable?.has(evt.index))}
					{@const isOpen = canEdit && !editable.get(evt.index).scoredBy}
					{@const score = `${evt.home}:${evt.away}`}
					<li class="event {evt.side}">
						<span class="content">
							<span class="goal-score">{evt.home}:{evt.away}</span>
							<span class="scorer" class:me={isCurrentUser(evt.scoredBy)} class:open={isOpen}>
								{isOpen ? $t("game_detail.goal_credit.open_scorer") : (scorerName ?? "?")}
							</span>
							{#if assistName}
								<span class="assist" class:me={isCurrentUser(evt.assistBy)}>
									{$t("game_detail.assisted_by", { name: assistName })}
								</span>
							{/if}
							{#if canEdit}
								<button
									type="button"
									class="btn btn-sm {isOpen ? 'btn-secondary' : 'btn-ghost'} edit"
									aria-label={isOpen
										? $t("game_detail.goal_credit.fill_in_aria", { score })
										: $t("game_detail.goal_credit.edit_aria", { score })}
									onclick={() => onEditGoal(evt.index)}
								>
									{isOpen ? $t("game_detail.goal_credit.fill_in") : $t("game_detail.goal_credit.edit")}
								</button>
							{/if}
						</span>
						<span class="minute">{evt.minute}</span>
					</li>
				{/each}
			</ol>
		{/if}
		<p class="label anchor">{$t("game_detail.timeline.kickoff")}</p>
	</div>
</Section>

<style>
.timeline {
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 16px;
}

.anchor {
	margin: 0;
	color: var(--color-muted);
	text-align: center;
}

.empty {
	margin: 0;
	padding: 8px 0;
	color: var(--color-muted);
	font-size: 14px;
	text-align: center;
}

.events {
	position: relative;
	display: flex;
	flex-direction: column;
	gap: 14px;
	margin: 0;
	padding: 0;
	list-style: none;
}

/* The time axis down the middle. */
.events::before {
	content: "";
	position: absolute;
	top: 0;
	bottom: 0;
	left: 50%;
	width: 2px;
	transform: translateX(-50%);
	background: var(--color-line);
}

.event {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 44px minmax(0, 1fr);
	align-items: center;
	gap: 10px;
}

.minute {
	position: relative;
	grid-column: 2;
	grid-row: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	min-width: 44px;
	height: 30px;
	padding: 0 4px;
	border-radius: var(--radius-badge);
	font-family: var(--font-cond);
	font-weight: 700;
	font-size: 13px;
	font-variant-numeric: tabular-nums;
}

.home .minute {
	background: var(--color-home);
	color: var(--color-on-home);
}

.away .minute {
	background: var(--color-away);
	color: var(--color-on-away);
}

.content {
	grid-row: 1;
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
	overflow-wrap: anywhere;
}

.home .content {
	grid-column: 1;
	align-items: flex-end;
	text-align: right;
}

.away .content {
	grid-column: 3;
	align-items: flex-start;
	text-align: left;
}

.goal-score {
	padding: 2px 8px;
	border-radius: var(--radius-badge);
	background: var(--color-score);
	color: var(--color-on-score);
	font-family: var(--font-num);
	font-weight: var(--num-weight);
	font-size: 14px;
	line-height: 1.2;
	font-variant-numeric: tabular-nums;
}

.scorer {
	font-weight: 700;
	font-size: 15px;
	line-height: 1.2;
}

.assist {
	color: var(--color-muted);
	font-size: 13px;
}

.scorer.me,
.assist.me {
	color: var(--color-brand);
}

.scorer.open {
	color: var(--color-muted);
	font-weight: 500;
}

/* 44 px touch target; the label stays on one line on narrow phones. */
.edit {
	margin-top: 2px;
	min-height: 44px;
	max-width: 100%;
	white-space: nowrap;
}

/* The ghost button's padding would inset its text from the column edge. */
.home .edit.btn-ghost {
	margin-right: -12px;
}

.away .edit.btn-ghost {
	margin-left: -12px;
}

/* In B the section is the white card, where a white secondary pill disappears. */
:global([data-variant="b"]) .edit.btn-secondary {
	background: var(--color-sunken);
}

.open-hint {
	margin: 0;
	padding: 10px 12px;
	color: var(--color-ink);
	font-size: 14px;
}
</style>
