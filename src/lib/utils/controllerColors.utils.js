/**
 * Controller colours for 2v1/2v2 games. FC27 marks each human's player with
 * a coloured triangle; the capture pipeline detects goals per colour and the
 * colour picked on the match poster turns "pink scored" into a person.
 *
 * The map is `{ [playerId]: color }`. A colour belongs to at most one player
 * per game. The last picks are remembered per device, because people tend to
 * grab the same controller again.
 */

import { realPlayerIds } from "#lib/utils/joker.utils.js";

/** Colours in the order FC27 shows them. Mirrors the API's CONTROLLER_COLORS. */
export const CONTROLLER_COLORS = Object.freeze([
	"yellow",
	"cyan",
	"pink",
	"purple",
]);

const STORAGE_KEY = "rbl:controller-colors";

/**
 * Whether the poster should ask for controller colours: only when at least
 * three real people play. In 1v1 the side already names the scorer.
 *
 * @param {string[]} home - Home ids, guests included
 * @param {string[]} away - Away ids, guests included
 * @returns {boolean}
 * @example
 * needsControllerColors(["a", "b"], ["c"]); // true
 * needsControllerColors(["a"], ["b"]); // false
 */
export function needsControllerColors(home, away) {
	return realPlayerIds(home).length + realPlayerIds(away).length >= 3;
}

/**
 * How many colour picks the poster still needs before kick-off. Every real
 * player needs one; with more than four real players only the four colours
 * can be handed out, so four picks are enough. 0 when no colours are needed
 * (1v1) or all are set.
 *
 * @param {Record<string, string>} colors - Current map
 * @param {string[]} home - Home ids, guests included
 * @param {string[]} away - Away ids, guests included
 * @returns {number}
 * @example
 * missingControllerColors({ a: "pink" }, ["a", "b"], ["c"]); // 2
 */
export function missingControllerColors(colors, home, away) {
	if (!needsControllerColors(home, away)) return 0;
	const ids = [...realPlayerIds(home), ...realPlayerIds(away)];
	const picked = Object.keys(colorsForLineup(colors, ids)).length;
	return Math.max(0, Math.min(ids.length, CONTROLLER_COLORS.length) - picked);
}

/**
 * Give `playerId` the colour `color`. Tapping the player's own colour again
 * clears it; a colour another player holds moves over to this player, so
 * there is never a duplicate.
 *
 * @param {Record<string, string>} colors - Current map
 * @param {string} playerId
 * @param {string} color - One of CONTROLLER_COLORS
 * @returns {Record<string, string>} a new map
 * @example
 * pickControllerColor({ a: "pink" }, "b", "pink"); // { b: "pink" }
 */
export function pickControllerColor(colors, playerId, color) {
	const next = {};
	for (const [id, c] of Object.entries(colors ?? {})) {
		if (id !== playerId && c !== color) next[id] = c;
	}
	if (colors?.[playerId] !== color) next[playerId] = color;
	return next;
}

/**
 * Keep only the colours of players who are in the lineup, so a pick from an
 * earlier game or a removed player never travels with the game.
 *
 * @param {Record<string, string>} colors
 * @param {string[]} playerIds - Real ids in the lineup
 * @returns {Record<string, string>} a new map
 * @example
 * colorsForLineup({ a: "pink", z: "cyan" }, ["a", "b"]); // { a: "pink" }
 */
export function colorsForLineup(colors, playerIds) {
	const next = {};
	const used = new Set();
	for (const id of playerIds ?? []) {
		const color = colors?.[id];
		if (CONTROLLER_COLORS.includes(color) && !used.has(color)) {
			next[id] = color;
			used.add(color);
		}
	}
	return next;
}

/**
 * Colours for a (changed) lineup: current picks of players who stay win,
 * then players without a pick get their remembered colour if it is free.
 *
 * @param {Record<string, string>} current - Picks made in this wizard
 * @param {Record<string, string>} remembered - This device's last picks
 * @param {string[]} playerIds - Real ids in the lineup
 * @returns {Record<string, string>} a new map
 * @example
 * prefillControllerColors({ a: "pink" }, { b: "pink", c: "cyan" }, ["a", "b", "c"]);
 * // → { a: "pink", c: "cyan" }
 */
export function prefillControllerColors(current, remembered, playerIds) {
	const next = colorsForLineup(current, playerIds);
	const used = new Set(Object.values(next));
	for (const id of playerIds ?? []) {
		const color = remembered?.[id];
		if (next[id] || !CONTROLLER_COLORS.includes(color) || used.has(color))
			continue;
		next[id] = color;
		used.add(color);
	}
	return next;
}

/**
 * The colours this device picked last, `{}` when nothing valid is stored or
 * `localStorage` is unavailable.
 *
 * @returns {Record<string, string>}
 * @example
 * colorsForLineup(loadControllerColors(), ids);
 */
export function loadControllerColors() {
	try {
		const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
			return {};
		return Object.fromEntries(
			Object.entries(parsed).filter(([, c]) => CONTROLLER_COLORS.includes(c)),
		);
	} catch {
		return {};
	}
}

/**
 * Remember the picks of a saved game on this device, merged over the older
 * ones: a colour taken by someone now drops out of the old owner's entry.
 *
 * @param {Record<string, string>} colors - Picks of the saved game
 * @returns {void}
 */
export function saveControllerColors(colors) {
	try {
		let merged = loadControllerColors();
		for (const [id, color] of Object.entries(colors ?? {})) {
			merged = Object.fromEntries(
				Object.entries(merged).filter(
					([other, c]) => other !== id && c !== color,
				),
			);
			merged[id] = color;
		}
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
	} catch {
		// Private mode or storage disabled: nothing is prefilled next time.
	}
}
