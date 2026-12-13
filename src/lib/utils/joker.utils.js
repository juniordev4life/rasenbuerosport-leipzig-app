const GUEST_PREFIX = "__guest__";

/** Most players per side the ELO engine rates (guests count as players). */
const MAX_RATED_PER_SIDE = 2;

/**
 * The ids the API knows: guests (`__guest__…`) are never sent.
 *
 * @param {string[]} ids
 * @returns {string[]}
 * @example
 * realPlayerIds(["a", "__guest__1"]); // ["a"]
 */
export function realPlayerIds(ids) {
	return (ids ?? []).filter((id) => !id.startsWith(GUEST_PREFIX));
}

/**
 * Whether a lineup can be rated at all: at least one real player and at
 * most two players on each side. Mirrors the API's `isRateableLineup`, so
 * the app does not ask for odds the API would answer with `rated: false`.
 *
 * @param {string[]} home - Home ids, guests included
 * @param {string[]} away - Away ids, guests included
 * @returns {boolean}
 * @example
 * isRateableLineup(["a"], ["b", "c"]); // true
 * isRateableLineup(["a", "b", "c"], ["d"]); // false
 */
export function isRateableLineup(home, away) {
	return (
		home.length <= MAX_RATED_PER_SIDE &&
		away.length <= MAX_RATED_PER_SIDE &&
		realPlayerIds(home).length > 0 &&
		realPlayerIds(away).length > 0
	);
}

/** Real minus sign, so "−17" reads like the rest of the app. */
const MINUS = "−";

/**
 * Rounds a 0…1 chance to whole percent; the away value is the rest, so
 * the two always add up to 100.
 *
 * @param {{ home: number, away: number }} chance
 * @returns {{ home: number, away: number }}
 * @example
 * chancePercent({ home: 0.652, away: 0.348 }); // { home: 65, away: 35 }
 */
export function chancePercent(chance) {
	const home = Math.round(chance.home * 100);
	return { home, away: 100 - home };
}

/**
 * Signed ELO number with a real minus sign.
 *
 * @param {number} n
 * @returns {string}
 * @example
 * formatElo(31); // "+31"
 * formatElo(-17); // "−17"
 */
export function formatElo(n) {
	return n < 0 ? `${MINUS}${Math.abs(n)}` : `+${n}`;
}

/**
 * What the joker card needs from an odds answer: the underdog side, the
 * real players on it with their remaining jokers, and the ELO preview.
 * `null` when no joker is on offer (balanced game, unrated lineup).
 *
 * @param {object|null} odds - The `data` of `POST /v1/games/odds`
 * @param {string[]} home - Home ids, guests included
 * @param {string[]} away - Away ids, guests included
 * @returns {{
 *   side: "home"|"away",
 *   chance: number,
 *   weeklyLimit: number,
 *   preview: { win: number, loss: number, winWithJoker: number, lossWithJoker: number }|null,
 *   candidates: Array<{ id: string, remaining: number }>,
 *   usedUp: boolean,
 * }|null}
 * @example
 * const offer = jokerOffer(odds, ["a"], ["b", "c"]);
 * if (offer?.usedUp) console.log("no joker left");
 */
export function jokerOffer(odds, home, away) {
	const side = odds?.joker?.side;
	if (!side) return null;
	const candidates = realPlayerIds(side === "home" ? home : away).map((id) => ({
		id,
		remaining: odds.joker.remaining?.[id] ?? 0,
	}));
	if (candidates.length === 0) return null;
	return {
		side,
		chance: odds.chance[side],
		weeklyLimit: odds.joker.weeklyLimit,
		preview: odds.joker.preview ?? null,
		candidates,
		usedUp: candidates.every((c) => c.remaining <= 0),
	};
}
