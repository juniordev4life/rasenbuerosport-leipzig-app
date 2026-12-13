/**
 * Random lineup helpers for the new-game lobby's "Zufall" mode: players
 * only say who is in, and the draw splits them into home and away.
 *
 * Guests: the rest of the wizard knows guests only by their side-bound
 * ids (`__guest__home`, `__guest__away`, at most one per side). In the
 * participant pool the two guests carry neutral ids (`__guest__1`,
 * `__guest__2`); the draw keeps them on different sides and maps them
 * onto the side ids.
 *
 * The draw is pure chance on purpose: the office plays in a small, steady
 * group, so balancing by ELO would keep putting the same pairs together.
 */

export const LOBBY_MAX_PER_SIDE = 5;
export const LOBBY_MAX_PARTICIPANTS = LOBBY_MAX_PER_SIDE * 2;
export const LOBBY_MIN_PARTICIPANTS = 2;

export const POOL_GUEST_IDS = Object.freeze(["__guest__1", "__guest__2"]);
export const SIDE_GUEST_IDS = Object.freeze({
	home: "__guest__home",
	away: "__guest__away",
});

/** Draws that may repeat the previous split before we accept it. */
const MAX_REDRAWS = 20;

const isPoolGuest = (id) => POOL_GUEST_IDS.includes(id);

/**
 * Map side-bound guest ids back to pool ids, e.g. when the lobby switches
 * from "Selbst wählen" to "Zufall". Player ids pass through unchanged.
 *
 * @param {string[]} ids
 * @returns {string[]} a new array
 * @example
 * toPoolIds(["jay", "__guest__away"]); // → ["jay", "__guest__2"]
 */
export function toPoolIds(ids) {
	return ids.map((id) => {
		if (id === SIDE_GUEST_IDS.home) return POOL_GUEST_IDS[0];
		if (id === SIDE_GUEST_IDS.away) return POOL_GUEST_IDS[1];
		return id;
	});
}

/**
 * Team sizes for a participant count: the bigger half first. Returns
 * `null` below the minimum or above the maximum.
 *
 * @param {number} count
 * @returns {{ big: number, small: number } | null}
 * @example
 * lineupSizes(5); // → { big: 3, small: 2 }
 * lineupSizes(1); // → null
 */
export function lineupSizes(count) {
	if (count < LOBBY_MIN_PARTICIPANTS || count > LOBBY_MAX_PARTICIPANTS) {
		return null;
	}
	const big = Math.ceil(count / 2);
	return { big, small: count - big };
}

/**
 * Fisher-Yates shuffle into a new array.
 *
 * @param {string[]} list
 * @param {() => number} random — returns a float in [0, 1)
 * @returns {string[]}
 */
function shuffle(list, random) {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/**
 * One random split in pool ids. The side that gets the extra player on an
 * odd count is random too, and two guests never share a side.
 *
 * @param {string[]} ids
 * @param {() => number} random
 * @returns {{ home: string[], away: string[] }}
 */
function splitOnce(ids, random) {
	const shuffled = shuffle(ids, random);
	const { big, small } = lineupSizes(shuffled.length);
	const homeSize = random() < 0.5 ? big : small;
	const home = shuffled.slice(0, homeSize);
	const away = shuffled.slice(homeSize);

	for (const [crowded, other] of [
		[home, away],
		[away, home],
	]) {
		if (crowded.filter(isPoolGuest).length < 2) continue;
		const guestAt = crowded.indexOf(POOL_GUEST_IDS[1]);
		const playerAt = other.findIndex((id) => !isPoolGuest(id));
		[crowded[guestAt], other[playerAt]] = [other[playerAt], crowded[guestAt]];
	}
	return { home, away };
}

/**
 * Replace pool guest ids with the side-bound ones of the side they landed on.
 *
 * @param {{ home: string[], away: string[] }} split — pool ids
 * @returns {{ home: string[], away: string[] }} side ids
 */
function toSideIds({ home, away }) {
	const map = (ids, side) =>
		ids.map((id) => (isPoolGuest(id) ? SIDE_GUEST_IDS[side] : id));
	return { home: map(home, "home"), away: map(away, "away") };
}

const sameMembers = (a, b) =>
	a.length === b.length && a.every((id) => b.includes(id));

/**
 * Split the participants into home and away at random. With `previousHome`
 * (the home side of the draw on screen) the result differs from it, so
 * "Neu auslosen" always changes something. Returns `null` when the count
 * is outside 2–10.
 *
 * @param {string[]} participants — player ids plus pool guest ids
 * @param {object} [options]
 * @param {string[]} [options.previousHome] — side ids of the last draw's home side
 * @param {() => number} [options.random] — RNG, injectable for tests
 * @returns {{ home: string[], away: string[] } | null} side ids, ready for the wizard
 * @example
 * drawRandomSides(["jay", "lena", "tobi", "__guest__1"]);
 * // → { home: ["tobi", "__guest__home"], away: ["lena", "jay"] }
 */
export function drawRandomSides(
	participants,
	{ previousHome = [], random = Math.random } = {},
) {
	if (!lineupSizes(participants.length)) return null;

	// Compare in side ids, which is what the screen shows: two guests are
	// both "Gast", so swapping only them would look like no change at all.
	let drawn = toSideIds(splitOnce(participants, random));
	for (
		let i = 0;
		i < MAX_REDRAWS &&
		previousHome.length > 0 &&
		sameMembers(drawn.home, previousHome);
		i++
	) {
		drawn = toSideIds(splitOnce(participants, random));
	}
	return drawn;
}
