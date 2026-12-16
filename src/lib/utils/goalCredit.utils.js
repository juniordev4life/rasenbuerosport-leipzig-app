/**
 * Correcting scorer and assist of a saved game (PATCH /v1/games/:id/goals).
 *
 * The capture pipeline credits 2v2 goals by controller colour and leaves a
 * goal open when it is not sure. Players of the game (and admins) fill the
 * gap or fix a wrong credit on the game page. Only sides with at least two
 * players can be edited: with one player the scorer is already known and
 * nobody can assist.
 */

/**
 * Whether the user may correct goals of this game: it is saved (not
 * pending) and the user played in it or is an admin.
 *
 * @param {object|null} game - Game detail from the API
 * @param {{ uid?: string, role?: string }|null} user - Signed-in user
 * @returns {boolean}
 * @example
 * canEditGoalCredits({ pending: false, game_players: [{ player_id: "u1" }] }, { uid: "u1" }); // true
 */
export function canEditGoalCredits(game, user) {
	if (!game || game.pending || !user?.uid) return false;
	if (user.role === "admin") return true;
	return (game.game_players ?? []).some((p) => p.player_id === user.uid);
}

/**
 * Goals whose credit can be edited, keyed by their index in `score_timeline`.
 * Uses the goal's `team` when present, otherwise the side whose count went
 * up (same rule as the API). Left out: other events, shootout kicks, own
 * goals (their scorer belongs to the conceding side) and goals whose side
 * cannot be told, and entries that did not move the score (the timeline
 * draws no row for them).
 *
 * @param {Array<object>} timeline - `score_timeline`
 * @param {Array<{ player_id: string, team: string }>} gamePlayers
 * @returns {Map<number, { index: number, side: "home"|"away", home: number, away: number, scoredBy: string|null, assistBy: string|null }>}
 * @example
 * editableGoals([{ home: 1, away: 0, period: "regular" }], players).get(0).side; // "home"
 */
export function editableGoals(timeline, gamePlayers) {
	const sideSize = { home: 0, away: 0 };
	for (const p of gamePlayers ?? []) {
		if (p.team in sideSize) sideSize[p.team] += 1;
	}
	const goals = new Map();
	let home = 0;
	let away = 0;
	(Array.isArray(timeline) ? timeline : []).forEach((e, index) => {
		const isGoal =
			e && typeof e === "object" && (e.event_type ?? "goal") === "goal";
		if (!isGoal || e.period === "penalty") return;
		// Only goals that moved the score: the timeline draws no row (and so
		// no edit button) for the others.
		const homeUp = e.home > home;
		const awayUp = e.away > away;
		let side = null;
		if (homeUp || awayUp) {
			if (e.team === "home" || e.team === "away") side = e.team;
			else side = homeUp ? "home" : "away";
		}
		home = e.home ?? home;
		away = e.away ?? away;
		const ownGoal = e.is_own_goal === true || e.goal_type === "own_goal";
		if (!side || ownGoal || sideSize[side] < 2) return;
		goals.set(index, {
			index,
			side,
			home: e.home,
			away: e.away,
			scoredBy: e.scored_by ?? null,
			assistBy: e.assist_by ?? null,
		});
	});
	return goals;
}

/**
 * Number of editable goals without a scorer.
 *
 * @param {Map<number, { scoredBy: string|null }>} goals - From editableGoals
 * @returns {number}
 * @example
 * openGoalCount(editableGoals(timeline, players)); // 2
 */
export function openGoalCount(goals) {
	let open = 0;
	for (const g of goals.values()) if (!g.scoredBy) open += 1;
	return open;
}

/**
 * Request body for one corrected goal. An empty choice is sent as `null`,
 * which clears the field; an assist equal to the scorer is dropped.
 *
 * @param {number} index - Position in `score_timeline`
 * @param {string|null} scorer - Player id or null
 * @param {string|null} assist - Player id or null
 * @returns {{ goals: Array<{ index: number, scored_by: string|null, assist_by: string|null }> }}
 * @example
 * goalCreditBody(2, "u1", "u2"); // { goals: [{ index: 2, scored_by: "u1", assist_by: "u2" }] }
 */
export function goalCreditBody(index, scorer, assist) {
	return {
		goals: [
			{
				index,
				scored_by: scorer || null,
				assist_by: assist && assist !== scorer ? assist : null,
			},
		],
	};
}
