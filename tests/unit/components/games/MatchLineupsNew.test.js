/**
 * Component test for MatchLineupsNew — the per-player stats line must
 * not credit an own goal as a goal (or its assist), and shows it as an
 * own goal instead.
 */

import { render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tolgee/svelte", async () => {
	const { readable } = await import("svelte/store");
	return {
		getTranslate: () => ({
			t: readable((key) => key),
		}),
	};
});

import MatchLineupsNew from "../../../../src/lib/components/games/MatchLineupsNew.svelte";

const homePlayers = [{ player_id: "p1", team: "home", profiles: { username: "Anna" } }];
const awayPlayers = [
	{ player_id: "p2", team: "away", profiles: { username: "Ben" } },
	{ player_id: "p3", team: "away", profiles: { username: "Cleo" } },
];

/** Stats line text under a player's name. */
function statsOf(name) {
	return screen.getByText(name).closest("li")?.querySelector(".stats")?.textContent ?? "";
}

describe("MatchLineupsNew", () => {
	it("shows a live-recorded own goal as an own goal, not as a goal or assist", () => {
		// Arrange: Ben scores into his own net (assisted by Cleo) for home
		const game = {
			score_home: 1,
			score_away: 1,
			score_timeline: [
				{
					event_type: "goal",
					team: "home",
					home: 1,
					away: 0,
					scored_by: "p2",
					assist_by: "p3",
					goal_type: "open_play",
					is_own_goal: true,
				},
				{ event_type: "goal", team: "away", home: 1, away: 1, scored_by: "p3" },
			],
		};

		// Act
		render(MatchLineupsNew, { game, homePlayers, awayPlayers });

		// Assert
		expect(statsOf("Ben")).toBe("1 match_hero.own_goal");
		expect(statsOf("Cleo")).toBe("1 match_hero.goal");
		expect(statsOf("Anna")).toBe("");
	});

	it("handles own goals marked through goal_type", () => {
		// Arrange
		const game = {
			score_home: 1,
			score_away: 0,
			score_timeline: [
				{ event_type: "goal", team: "home", home: 1, away: 0, scored_by: "p2", goal_type: "own_goal" },
			],
		};

		// Act
		render(MatchLineupsNew, { game, homePlayers, awayPlayers });

		// Assert
		expect(statsOf("Ben")).toBe("1 match_hero.own_goal");
	});

	it("lists goals, assists and own goals together", () => {
		// Arrange
		const game = {
			score_home: 0,
			score_away: 3,
			score_timeline: [
				{ event_type: "goal", team: "away", home: 0, away: 1, scored_by: "p2", assist_by: "p3" },
				{ event_type: "goal", team: "away", home: 0, away: 2, scored_by: "p2" },
				{ event_type: "goal", team: "away", home: 0, away: 3, scored_by: "p3", assist_by: "p2" },
				{ event_type: "card", team: "away", player_id: "p2", card_type: "yellow" },
			],
		};

		// Act
		render(MatchLineupsNew, { game, homePlayers, awayPlayers });

		// Assert
		expect(statsOf("Ben")).toBe("2 match_hero.goals · 1 match_hero.assist");
		expect(statsOf("Cleo")).toBe("1 match_hero.goal · 1 match_hero.assist");
	});

	it("pluralises own goals and keeps them next to real goals", () => {
		// Arrange: Ben scores one real goal and two own goals
		const game = {
			score_home: 2,
			score_away: 1,
			score_timeline: [
				{ event_type: "goal", team: "away", home: 0, away: 1, scored_by: "p2" },
				{ event_type: "goal", team: "home", home: 1, away: 1, scored_by: "p2", is_own_goal: true },
				{ event_type: "goal", team: "home", home: 2, away: 1, scored_by: "p2", goal_type: "own_goal" },
			],
		};

		// Act
		render(MatchLineupsNew, { game, homePlayers, awayPlayers });

		// Assert
		expect(statsOf("Ben")).toBe("1 match_hero.goal · 2 match_hero.own_goals");
	});

	it("ignores null timeline entries", () => {
		// Arrange
		const game = {
			score_home: 1,
			score_away: 0,
			score_timeline: [null, { event_type: "goal", team: "home", home: 1, away: 0, scored_by: "p1" }],
		};

		// Act
		render(MatchLineupsNew, { game, homePlayers, awayPlayers });

		// Assert
		expect(statsOf("Anna")).toBe("1 match_hero.goal");
	});
});
