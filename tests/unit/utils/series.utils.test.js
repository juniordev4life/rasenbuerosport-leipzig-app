import { describe, expect, it } from "vitest";
import { detectUserSeries } from "../../../src/lib/utils/series.utils.js";

/** A finished 1v1 game; the user plays home. */
function game(scoreHome, scoreAway) {
	return {
		score_home: scoreHome,
		score_away: scoreAway,
		game_players: [
			{ player_id: "me", team: "home" },
			{ player_id: "rival", team: "away" },
		],
		score_timeline: [],
	};
}

describe("detectUserSeries", () => {
	it("returns a win streak with its length and no text", () => {
		// Arrange: newest first, three wins then a loss
		const games = [game(3, 1), game(2, 0), game(4, 2), game(0, 1)];

		// Act
		const series = detectUserSeries(games, "me");

		// Assert
		const streak = series.find((s) => s.type === "win_streak");
		expect(streak).toEqual({ id: "me-win-streak", type: "win_streak", count: 3 });
	});

	it("returns nothing without games or user", () => {
		// Arrange + Act + Assert
		expect(detectUserSeries([], "me")).toEqual([]);
		expect(detectUserSeries([game(1, 0)], null)).toEqual([]);
	});

	it("does not count own goals toward a scoring series", () => {
		// Arrange: two games where "me" has two goals and one own goal each
		const ownGoalGame = () => ({
			...game(2, 1),
			score_timeline: [
				{ event_type: "goal", team: "home", scored_by: "me" },
				{ event_type: "goal", team: "home", scored_by: "me" },
				{
					event_type: "goal",
					team: "away",
					scored_by: "me",
					goal_type: "open_play",
					is_own_goal: true,
				},
			],
		});
		const games = [ownGoalGame(), ownGoalGame()];

		// Act
		const series = detectUserSeries(games, "me");

		// Assert
		expect(series.find((s) => s.type === "scoring")).toBeUndefined();
	});

	it("counts three real goals in two games as a scoring series", () => {
		// Arrange
		const hatTrickGame = () => ({
			...game(3, 0),
			score_timeline: [1, 2, 3].map(() => ({
				event_type: "goal",
				team: "home",
				scored_by: "me",
			})),
		});

		// Act
		const series = detectUserSeries([hatTrickGame(), hatTrickGame()], "me");

		// Assert
		expect(series.find((s) => s.type === "scoring")).toEqual({
			id: "me-scoring",
			type: "scoring",
			count: 2,
		});
	});
});
