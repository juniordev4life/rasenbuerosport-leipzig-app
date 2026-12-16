import { describe, expect, it } from "vitest";
import {
	canEditGoalCredits,
	editableGoals,
	goalCreditBody,
	openGoalCount,
} from "../../../src/lib/utils/goalCredit.utils.js";

const PLAYERS_2V2 = [
	{ player_id: "h1", team: "home" },
	{ player_id: "h2", team: "home" },
	{ player_id: "a1", team: "away" },
	{ player_id: "a2", team: "away" },
];

const TIMELINE = [
	{ home: 1, away: 0, team: "home", period: "regular", scored_by: "h1" },
	{ event_type: "card", card_type: "yellow", player_id: "a1", team: "away", period: "regular" },
	{ home: 1, away: 1, period: "regular" },
	{ home: 2, away: 1, team: "home", period: "penalty", scored_by: "h2" },
];

describe("canEditGoalCredits", () => {
	const game = { pending: false, game_players: PLAYERS_2V2 };

	it("allows players of the game and admins", () => {
		expect(canEditGoalCredits(game, { uid: "a2" })).toBe(true);
		expect(canEditGoalCredits(game, { uid: "x", role: "admin" })).toBe(true);
	});

	it("refuses everyone else, pending games and signed-out users", () => {
		expect(canEditGoalCredits(game, { uid: "x" })).toBe(false);
		expect(canEditGoalCredits({ ...game, pending: true }, { uid: "h1" })).toBe(false);
		expect(canEditGoalCredits(game, null)).toBe(false);
		expect(canEditGoalCredits(null, { uid: "h1" })).toBe(false);
	});
});

describe("editableGoals", () => {
	it("leaves own goals and goals of an unknown side out, like the API", () => {
		const players = [
			{ player_id: "h1", team: "home" },
			{ player_id: "h2", team: "home" },
			{ player_id: "a1", team: "away" },
			{ player_id: "a2", team: "away" },
		];
		const timeline = [
			{ home: 1, away: 0, team: "home", is_own_goal: true, scored_by: "a1" },
			{ home: 1, away: 1 },
			{ home: 1, away: 1 },
			{ home: 2, away: 1, team: "home", goal_type: "own_goal" },
			{ team: "away", scored_by: "a1" },
		];
		expect([...editableGoals(timeline, players).keys()]).toEqual([1]);
	});

	it("keys goals by timeline index, derives a missing side, skips cards and shootout kicks", () => {
		const goals = editableGoals(TIMELINE, PLAYERS_2V2);
		expect([...goals.keys()]).toEqual([0, 2]);
		expect(goals.get(0)).toMatchObject({ side: "home", scoredBy: "h1", assistBy: null });
		expect(goals.get(2)).toMatchObject({ side: "away", scoredBy: null, home: 1, away: 1 });
	});

	it("leaves out sides with a single player", () => {
		const players = PLAYERS_2V2.filter((p) => p.player_id !== "a2");
		expect([...editableGoals(TIMELINE, players).keys()]).toEqual([0]);
	});

	it("handles a missing timeline", () => {
		expect(editableGoals(null, PLAYERS_2V2).size).toBe(0);
	});
});

describe("openGoalCount", () => {
	it("counts goals without a scorer", () => {
		expect(openGoalCount(editableGoals(TIMELINE, PLAYERS_2V2))).toBe(1);
	});
});

describe("goalCreditBody", () => {
	it("sends scorer and assist", () => {
		expect(goalCreditBody(2, "a1", "a2")).toEqual({
			goals: [{ index: 2, scored_by: "a1", assist_by: "a2" }],
		});
	});

	it("sends null for no assist and drops an assist equal to the scorer", () => {
		expect(goalCreditBody(0, "h1", null).goals[0].assist_by).toBeNull();
		expect(goalCreditBody(0, "h1", "h1").goals[0].assist_by).toBeNull();
	});
});
