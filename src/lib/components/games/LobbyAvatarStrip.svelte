<script>
import PlayerAvatar from "#lib/components/ui/PlayerAvatar.svelte";

/**
 * The lobby's avatar picker: two rows of tiles that fill column by
 * column and scroll sideways. Used by both lobby modes — each team card
 * in "Selbst wählen", the "Wer ist dabei?" card in "Zufall".
 *
 * A pressed tile shows a red bar under the name (design A) or a ring and
 * a check mark in the team colour (design B). The team colour comes from
 * the surrounding card's `--team` / `--on-team` custom properties, with
 * the brand red as the fallback.
 *
 * @type {{
 *   tiles: Array<{
 *     id: string,
 *     name: string,
 *     avatarUrl?: string|null,
 *     guest?: boolean,
 *     pressed: boolean,
 *     disabled?: boolean,
 *     onboardingId?: string|null,
 *   }>,
 *   onToggle: (id: string) => void,
 *   onboardingId?: string|null,
 * }}
 */
let { tiles, onToggle, onboardingId = null } = $props();

/**
 * Whether the strip overflows its viewport horizontally. Drives the
 * right-edge swipe hint, so 4–6 player cases stay free of a misleading
 * indicator.
 */
let overflow = $state(false);

/**
 * Svelte action: reports whether `node` has horizontal overflow via the
 * supplied callback. Watches geometry (ResizeObserver) and child-list
 * changes (MutationObserver) so the hint follows rotation, new players
 * landing, and the like.
 *
 * @param {HTMLElement} node
 * @param {(canScroll: boolean) => void} onChange
 * @returns {{ destroy: () => void }}
 * @example
 * <div use:trackHorizontalOverflow={(can) => (overflow = can)}>…</div>
 */
function trackHorizontalOverflow(node, onChange) {
	const check = () => onChange(node.scrollWidth - node.clientWidth > 1);
	const ro = new ResizeObserver(check);
	const mo = new MutationObserver(check);
	ro.observe(node);
	mo.observe(node, { childList: true, subtree: false });
	check();
	return {
		destroy() {
			ro.disconnect();
			mo.disconnect();
		},
	};
}
</script>

<div class="strip-wrap">
	<!--
		Columns are sized just under 1/3 of the visible width so a 7th-player
		column peeks into view — a stronger swipe cue than the scroll hint alone.
	-->
	<div
		data-onboarding={onboardingId}
		use:trackHorizontalOverflow={(can) => (overflow = can)}
		class="strip"
	>
		{#each tiles as tile (tile.id)}
			<button
				type="button"
				disabled={tile.disabled}
				onclick={() => onToggle(tile.id)}
				data-onboarding={tile.onboardingId ?? null}
				class="tile"
				class:guest={tile.guest}
				aria-pressed={tile.pressed}
				aria-label={tile.name}
			>
				<span class="tile-avatar">
					<PlayerAvatar player={{ id: tile.id, name: tile.name, avatarUrl: tile.avatarUrl ?? null }} size={48} />
					<span class="tile-check" aria-hidden="true">
						<svg viewBox="0 0 10 10" width="10" height="10"><path d="M1.5 5.2l2.3 2.3 4.7-5" /></svg>
					</span>
				</span>
				<span class="tile-name">{tile.name}</span>
				<span class="tile-bar" aria-hidden="true"></span>
			</button>
		{/each}
	</div>

	{#if overflow}
		<span class="scroll-hint" aria-hidden="true">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
				<polyline points="9 18 15 12 9 6" />
			</svg>
		</span>
	{/if}
</div>

<style>
.strip-wrap {
	position: relative;
}

.strip {
	display: grid;
	grid-template-rows: auto auto;
	grid-auto-flow: column;
	grid-auto-columns: calc((100% - 2 * 10px) / 3.3);
	gap: 14px 10px;
	padding: 8px 14px 6px;
	overflow-x: auto;
	scroll-padding-inline: 14px;
	scrollbar-width: none;
}

.strip::-webkit-scrollbar {
	display: none;
}

.tile {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
	min-width: 0;
	padding: 0;
	border: 0;
	background: none;
	color: var(--color-ink);
	user-select: none;
	cursor: pointer;
	transition: transform 120ms;
}

.tile:active:not(:disabled) {
	transform: scale(0.95);
}

.tile:disabled {
	opacity: 0.35;
	cursor: not-allowed;
}

.tile-avatar {
	position: relative;
	display: inline-flex;
}

.tile-name {
	max-width: 100%;
	overflow: hidden;
	font-size: 13px;
	font-weight: 700;
	line-height: 1.25;
	text-overflow: ellipsis;
	white-space: nowrap;
}

/* A: picked tiles turn red — avatar, name and the bar under it. */
.tile-bar {
	width: 24px;
	height: 3px;
	background: transparent;
}

.tile[aria-pressed="true"] .tile-name {
	color: var(--color-brand);
}

.tile[aria-pressed="true"] .tile-bar {
	background: var(--color-brand);
}

.tile.guest :global(.avatar) {
	--avatar-bg: var(--color-muted);
	--avatar-fg: var(--color-surface);
}

:global(:root:not([data-variant="b"])) .tile[aria-pressed="true"] :global(.avatar) {
	--avatar-bg: var(--color-brand);
	--avatar-fg: var(--color-on-brand);
}

.tile-check {
	position: absolute;
	top: -6px;
	right: -10px;
	display: none;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	border: 2px solid var(--color-surface);
	border-radius: 999px;
	background: var(--team, var(--color-brand));
	color: var(--on-team, var(--color-on-brand));
}

.tile-check path {
	fill: none;
	stroke: currentColor;
	stroke-width: 2;
	stroke-linecap: round;
	stroke-linejoin: round;
}

/* Right-edge swipe cue, only while the strip actually overflows. */
.scroll-hint {
	position: absolute;
	right: 8px;
	top: 50%;
	z-index: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 30px;
	height: 30px;
	margin-top: -15px;
	border: 1px solid var(--color-line);
	border-radius: 999px;
	background: var(--color-surface);
	color: var(--color-ink);
	box-shadow: var(--shadow-raised);
	pointer-events: none;
	animation: scroll-hint-bob 1.8s ease-in-out infinite;
}

@keyframes scroll-hint-bob {
	50% {
		transform: translateX(3px);
	}
}

/* ── Design B: round avatars with a ring and check in the team colour ── */
:global([data-variant="b"]) .tile-bar {
	display: none;
}

:global([data-variant="b"]) .tile[aria-pressed="true"] .tile-name {
	color: var(--color-ink);
}

:global([data-variant="b"]) .tile[aria-pressed="true"] :global(.avatar) {
	box-shadow:
		0 0 0 2px var(--color-surface),
		0 0 0 5px var(--team, var(--color-brand));
}

:global([data-variant="b"]) .tile[aria-pressed="true"] .tile-check {
	display: flex;
}

/* Desktop: fixed tile width, as many columns as the card has room for. */
@media (min-width: 1024px) {
	.strip {
		grid-auto-columns: 96px;
	}
}
</style>
