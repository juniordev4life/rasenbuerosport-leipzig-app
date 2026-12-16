import { describe, expect, it } from "vitest";
import { primaryMarker } from "../../../src/lib/utils/matchMarkers.utils.js";

const players = [
	{ player_id: "p1", profiles: { username: "Anna" } },
	{ player_id: "p2", profiles: { username: "Ben" } },
];

/** A 3:2 game whose goals alternate so neither comeback nor klar applies. */
function game(goals) {
	return { score_home: 3, score_away: 2, score_timeline: goals, game_players: players };
}

describe("primaryMarker hattrick", () => {
	it("marks a hattrick for three goals by one player", () => {
		// Arrange
		const timeline = [
			{ event_type: "goal", team: "home", home: 1, away: 0, scored_by: "p1" },
			{ event_type: "goal", team: "away", home: 1, away: 1, scored_by: "p2" },
			{ event_type: "goal", team: "home", home: 2, away: 1, scored_by: "p1" },
			{ event_type: "goal", team: "away", home: 2, away: 2, scored_by: "p2" },
			{ event_type: "goal", team: "home", home: 3, away: 2, scored_by: "p1" },
		];

		// Act
		const marker = primaryMarker(game(timeline));

		// Assert
		expect(marker).toEqual({ type: "hattrick", scorerName: "Anna" });
	});

	it("does not count own goals toward a hattrick", () => {
		// Arrange: Ben's third "goal" went into his own net for home
		const timeline = [
			{ event_type: "goal", team: "away", home: 0, away: 1, scored_by: "p2" },
			{ event_type: "goal", team: "home", home: 1, away: 1, scored_by: "p1" },
			{ event_type: "goal", team: "away", home: 1, away: 2, scored_by: "p2" },
			{
				event_type: "goal",
				team: "home",
				home: 2,
				away: 2,
				scored_by: "p2",
				goal_type: "open_play",
				is_own_goal: true,
			},
			{ event_type: "goal", team: "home", home: 3, away: 2, scored_by: "p1" },
		];

		// Act
		const marker = primaryMarker(game(timeline));

		// Assert
		expect(marker?.type).not.toBe("hattrick");
	});

	it("ignores own goals marked through goal_type as well", () => {
		// Arrange
		const timeline = [
			{ event_type: "goal", team: "away", home: 0, away: 1, scored_by: "p2" },
			{ event_type: "goal", team: "home", home: 1, away: 1, scored_by: "p1" },
			{ event_type: "goal", team: "away", home: 1, away: 2, scored_by: "p2" },
			{ event_type: "goal", team: "home", home: 2, away: 2, scored_by: "p2", goal_type: "own_goal" },
			{ event_type: "goal", team: "home", home: 3, away: 2, scored_by: "p1" },
		];

		// Act
		const marker = primaryMarker(game(timeline));

		// Assert
		expect(marker?.type).not.toBe("hattrick");
	});

	it("still marks a hattrick when the player also scored an own goal", () => {
		// Arrange
		const timeline = [
			{ event_type: "goal", team: "home", home: 1, away: 0, scored_by: "p1" },
			{ event_type: "goal", team: "away", home: 1, away: 1, scored_by: "p2", assist_by: "p1" },
			{ event_type: "goal", team: "home", home: 2, away: 1, scored_by: "p1" },
			{ event_type: "goal", team: "away", home: 2, away: 2, scored_by: "p1", is_own_goal: true },
			{ event_type: "goal", team: "home", home: 3, away: 2, scored_by: "p1" },
		];

		// Act
		const marker = primaryMarker(game(timeline));

		// Assert
		expect(marker).toEqual({ type: "hattrick", scorerName: "Anna" });
	});
});
