/**
 * How the new-game lobby builds the teams: "manual" (players pick their
 * side, the default) or "random" (players say who is in, a draw picks
 * the sides). The last choice is remembered per device.
 */

import { toPoolIds } from "#lib/utils/randomLineup.utils.js";

export const LOBBY_MODES = Object.freeze({
	MANUAL: "manual",
	RANDOM: "random",
});

const STORAGE_KEY = "rbl:lobby-mode";

/**
 * The lobby mode this device used last; "manual" when nothing is stored,
 * the value is unknown, or `localStorage` is unavailable.
 *
 * @returns {"manual"|"random"}
 * @example
 * let lobbyMode = $state(loadLobbyMode());
 */
export function loadLobbyMode() {
	try {
		const stored = window.localStorage.getItem(STORAGE_KEY);
		return stored === LOBBY_MODES.RANDOM
			? LOBBY_MODES.RANDOM
			: LOBBY_MODES.MANUAL;
	} catch {
		return LOBBY_MODES.MANUAL;
	}
}

/**
 * Remember the lobby mode on this device. No-ops when `localStorage` is
 * unavailable.
 *
 * @param {"manual"|"random"} mode
 * @returns {void}
 */
export function saveLobbyMode(mode) {
	try {
		window.localStorage.setItem(STORAGE_KEY, mode);
	} catch {
		// Private mode or storage disabled: the default applies next time.
	}
}

/**
 * Lobby state after a mode switch, so nobody has to pick the players again:
 * - manual → random: everyone on a side becomes a participant (or the
 *   earlier participants stay when no side has anyone); the sides clear,
 *   so the draw starts fresh.
 * - random → manual: a draw on screen becomes the manual assignment, to
 *   tweak it; without one the sides stay empty. Participants are kept for
 *   the way back.
 *
 * @param {object} state
 * @param {"manual"|"random"} state.to — the mode being switched to
 * @param {string[]} state.homePlayers — side ids
 * @param {string[]} state.awayPlayers — side ids
 * @param {string[]} state.participants — pool ids
 * @returns {{ homePlayers: string[], awayPlayers: string[], participants: string[] }}
 * @example
 * switchLobbyMode({ to: "random", homePlayers: ["jay"], awayPlayers: ["__guest__away"], participants: [] });
 * // → { homePlayers: [], awayPlayers: [], participants: ["jay", "__guest__2"] }
 */
export function switchLobbyMode({
	to,
	homePlayers,
	awayPlayers,
	participants,
}) {
	if (to === LOBBY_MODES.RANDOM) {
		const assigned = toPoolIds([...homePlayers, ...awayPlayers]);
		return {
			homePlayers: [],
			awayPlayers: [],
			participants: assigned.length > 0 ? assigned : participants,
		};
	}
	return { homePlayers, awayPlayers, participants };
}
