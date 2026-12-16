import { describe, expect, it } from "vitest";
import {
	isGoalEvent,
	isOwnGoal,
	isScorerGoal,
} from "../../../src/lib/utils/goalEvents.utils.js";

describe("goalEvents utils", () => {
	it("treats entries without event_type as goals", () => {
		// Arrange + Act + Assert
		expect(isGoalEvent({ scored_by: "p1" })).toBe(true);
		expect(isGoalEvent({ event_type: "card", player_id: "p1" })).toBe(false);
		expect(isGoalEvent(null)).toBe(false);
	});

	it("flags a live-recorded own goal with a normal goal_type", () => {
		// Arrange
		const event = {
			event_type: "goal",
			goal_type: "open_play",
			is_own_goal: true,
			scored_by: "p1",
		};

		// Act + Assert
		expect(isOwnGoal(event)).toBe(true);
		expect(isScorerGoal(event)).toBe(false);
	});

	it("flags an own goal marked through goal_type", () => {
		// Arrange
		const event = { event_type: "goal", goal_type: "own_goal", scored_by: "p1" };

		// Act + Assert
		expect(isOwnGoal(event)).toBe(true);
		expect(isScorerGoal(event)).toBe(false);
	});

	it("credits a regular goal to its scorer", () => {
		// Arrange
		const event = { event_type: "goal", goal_type: "open_play", scored_by: "p1" };

		// Act + Assert
		expect(isOwnGoal(event)).toBe(false);
		expect(isScorerGoal(event)).toBe(true);
	});

	it("does not credit a goal without a scorer or a non-goal event", () => {
		// Arrange + Act + Assert
		expect(isScorerGoal({ event_type: "goal", scored_by: null })).toBe(false);
		expect(
			isScorerGoal({ event_type: "penalty_missed", scored_by: "p1" }),
		).toBe(false);
	});
});
