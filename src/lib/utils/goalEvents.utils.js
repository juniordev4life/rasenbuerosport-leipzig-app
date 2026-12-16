/**
 * Helpers for reading goal events in a game's `score_timeline`.
 *
 * On a goal event, `team` is the side the goal counts for and `scored_by`
 * is the player who put the ball in. An own goal is marked with
 * `is_own_goal: true` (the live-match recorder keeps a normal `goal_type`
 * such as `open_play`) or, in older data, `goal_type: "own_goal"`. Its
 * `scored_by` then belongs to the conceding side, so it must not count
 * as that player's goal. This mirrors the API's ELO and season-facts code.
 */

/**
 * Whether a timeline entry is a goal event. Entries without an
 * `event_type` predate the field and are goals.
 *
 * @param {object|null|undefined} event Timeline entry.
 * @returns {boolean}
 * @example
 *   isGoalEvent({ event_type: "card" }); // → false
 *   isGoalEvent({ scored_by: "p1" }); // → true
 */
export function isGoalEvent(event) {
	if (!event || typeof event !== "object") return false;
	return (event.event_type ?? "goal") === "goal";
}

/**
 * Whether a timeline entry is an own goal.
 *
 * @param {object|null|undefined} event Timeline entry.
 * @returns {boolean}
 * @example
 *   isOwnGoal({ event_type: "goal", goal_type: "open_play", is_own_goal: true }); // → true
 *   isOwnGoal({ event_type: "goal", goal_type: "own_goal" }); // → true
 *   isOwnGoal({ event_type: "goal", goal_type: "open_play" }); // → false
 */
export function isOwnGoal(event) {
	if (!isGoalEvent(event)) return false;
	return event.is_own_goal === true || event.goal_type === "own_goal";
}

/**
 * Whether a timeline entry is a goal that counts for its `scored_by`
 * player: a goal event with a scorer that is not an own goal.
 *
 * @param {object|null|undefined} event Timeline entry.
 * @returns {boolean}
 * @example
 *   isScorerGoal({ event_type: "goal", scored_by: "p1" }); // → true
 *   isScorerGoal({ event_type: "goal", scored_by: "p1", is_own_goal: true }); // → false
 */
export function isScorerGoal(event) {
	return isGoalEvent(event) && Boolean(event.scored_by) && !isOwnGoal(event);
}
