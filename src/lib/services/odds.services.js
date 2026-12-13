import { post } from "#lib/services/api.services.js";
import { isRateableLineup, realPlayerIds } from "#lib/utils/joker.utils.js";

/** Message the API answers with when it refuses a joker (HTTP 422). */
export const JOKER_REJECTED_MESSAGE = "Joker not allowed";

/**
 * Asks the API for the win chance and joker offer of a lineup. Never
 * throws: an unrated lineup, an unrated answer or any failure gives
 * `null`, and the caller simply shows nothing.
 *
 * @param {string[]} home - Home ids, guests included
 * @param {string[]} away - Away ids, guests included
 * @returns {Promise<object|null>} The `data` of `POST /v1/games/odds`, or null
 * @example
 * const odds = await fetchOdds(["a"], ["b"]);
 * if (odds) console.log(odds.chance.home); // 0.652
 */
export async function fetchOdds(home, away) {
	if (!isRateableLineup(home, away)) return null;
	try {
		const res = await post("/v1/games/odds", {
			home: realPlayerIds(home),
			away: realPlayerIds(away),
		});
		return res.data?.rated ? res.data : null;
	} catch (err) {
		console.error("Failed to load odds:", err);
		return null;
	}
}

/**
 * Loads the odds for a lineup and reports them through `onSettled`
 * (once, with `null` on failure). Meant for the body of an `$effect`:
 * it returns a cleanup that drops the answer of a request the lineup
 * has already outrun, so a slow stale response never overwrites a newer
 * one. The ids are read synchronously, so the effect tracks the lineup.
 *
 * @param {string[]} home
 * @param {string[]} away
 * @param {(odds: object|null) => void} onSettled
 * @returns {() => void} Cleanup that ignores the pending answer
 * @example
 * $effect(() => {
 *   odds = null;
 *   return loadOdds(homePlayers, awayPlayers, (o) => (odds = o));
 * });
 */
export function loadOdds(home, away, onSettled) {
	let stale = false;
	fetchOdds([...home], [...away]).then((odds) => {
		if (!stale) onSettled(odds);
	});
	return () => {
		stale = true;
	};
}

/**
 * Saves a game, with the joker when one was drawn. If the API refuses the
 * joker (422 "Joker not allowed", e.g. the ratings moved or the weekly
 * limit was hit meanwhile) the game is saved again without it.
 *
 * @param {object} body - The `POST /v1/games` payload, without `joker`
 * @param {{ side: "home"|"away", playerId: string }|null} joker
 * @returns {Promise<{ res: object, jokerDropped: boolean }>}
 * @throws Any other API error
 * @example
 * const { res, jokerDropped } = await saveGameWithJoker(body, joker);
 */
export async function saveGameWithJoker(body, joker) {
	if (!joker)
		return { res: await post("/v1/games", body), jokerDropped: false };
	try {
		const res = await post("/v1/games", {
			...body,
			joker: { side: joker.side, player_id: joker.playerId },
		});
		return { res, jokerDropped: false };
	} catch (err) {
		if (err?.message !== JOKER_REJECTED_MESSAGE) throw err;
		return { res: await post("/v1/games", body), jokerDropped: true };
	}
}
