import { describe, expect, it } from "vitest";
import {
	cancelEntry,
	confirmEntry,
	getEventTimeError,
	initialLiveMatchState,
	longPressPlayer,
	removeEventAt,
	selectPlayer,
	toggleCardMode,
} from "#lib/utils/liveMatchState.utils.js";

describe("getEventTimeError", () => {
	it.each([
		["an empty field", Number.NaN],
		["minute 0", 0],
		["minute 121", 121],
	])("rejects %s as out of range", (_label, minute) => {
		// Arrange + Act
		const error = getEventTimeError([], minute, null);

		// Assert
		expect(error).toEqual({ reason: "range" });
	});

	it("rejects stoppage time above +10", () => {
		// Arrange + Act
		const error = getEventTimeError([], 90, 11);

		// Assert
		expect(error).toEqual({ reason: "stoppage_range" });
	});

	it("accepts any minute from 1 to 120 on an empty match", () => {
		// Arrange + Act + Assert
		expect(getEventTimeError([], 1, null)).toBeNull();
		expect(getEventTimeError([], 120, 4)).toBeNull();
	});

	it("accepts the last event's minute and rejects an earlier one", () => {
		// Arrange
		const events = [{ minute: 30, stoppage: 0 }];

		// Act
		const sameMinute = getEventTimeError(events, 30, null);
		const earlier = getEventTimeError(events, 29, null);

		// Assert
		expect(sameMinute).toBeNull();
		expect(earlier).toEqual({ reason: "floor", earliest: "30" });
	});

	it("accepts stoppage time right after an event in the same minute", () => {
		// Arrange
		const events = [{ minute: 45, stoppage: 0 }];

		// Act + Assert
		expect(getEventTimeError(events, 45, 2)).toBeNull();
	});

	it("keeps the stoppage order within a stoppage minute", () => {
		// Arrange
		const events = [{ minute: 45, stoppage: 3 }];

		// Act
		const withoutStoppage = getEventTimeError(events, 45, null);
		const lowerStoppage = getEventTimeError(events, 45, 2);

		// Assert
		expect(withoutStoppage).toEqual({ reason: "floor", earliest: "45+3" });
		expect(lowerStoppage).toEqual({ reason: "floor", earliest: "45+3" });
		expect(getEventTimeError(events, 45, 3)).toBeNull();
		expect(getEventTimeError(events, 46, null)).toBeNull();
	});
});

describe("next entry defaults", () => {
	it.each([
		["a regular minute", { minute: 30, stoppage: 0 }, 30, null],
		["stoppage time", { minute: 45, stoppage: 3 }, 45, 3],
	])("start on the last event's time after %s", (_label, last, minute, stoppage) => {
		// Arrange
		const state = { ...initialLiveMatchState(), events: [last] };

		// Act
		const next = cancelEntry(state);

		// Assert
		expect(next.minute).toBe(minute);
		expect(next.stoppageMinutes).toBe(stoppage);
	});
});

/**
 * Record a goal through the same reducers the live-match page uses:
 * a tap starts a regular goal, a long press an own goal.
 */
function recordGoal(state, { playerId, side, ownGoal = false }) {
	const start = ownGoal ? longPressPlayer : selectPlayer;
	return confirmEntry(start(state, { playerId, side }));
}

/** Home 1:0, own goal by an away player 2:0, away 2:1. */
function matchWithOwnGoal() {
	let state = initialLiveMatchState();
	state = recordGoal(state, { playerId: "home-1", side: "home" });
	state = recordGoal(state, {
		playerId: "away-1",
		side: "away",
		ownGoal: true,
	});
	return recordGoal(state, { playerId: "away-2", side: "away" });
}

const scoreLine = (events) =>
	events.map(({ scored_by, team, home, away }) => ({
		scored_by,
		team,
		home,
		away,
	}));

describe("removeEventAt with an own goal", () => {
	it("keeps the own goal on the benefiting side when an earlier goal is removed", () => {
		// Arrange
		const state = matchWithOwnGoal();

		// Act
		const next = removeEventAt(state, 0);

		// Assert
		expect(scoreLine(next.events)).toEqual([
			{ scored_by: "away-1", team: "home", home: 1, away: 0 },
			{ scored_by: "away-2", team: "away", home: 1, away: 1 },
		]);
		expect(next.events[0].is_own_goal).toBe(true);
		expect(next.scoreHome).toBe(1);
		expect(next.scoreAway).toBe(1);
	});

	it("keeps the own goal on the benefiting side when a later goal is removed", () => {
		// Arrange
		const state = matchWithOwnGoal();

		// Act
		const next = removeEventAt(state, 2);

		// Assert
		expect(scoreLine(next.events)).toEqual([
			{ scored_by: "home-1", team: "home", home: 1, away: 0 },
			{ scored_by: "away-1", team: "home", home: 2, away: 0 },
		]);
		expect(next.scoreHome).toBe(2);
		expect(next.scoreAway).toBe(0);
	});
});

describe("removeEventAt edge cases", () => {
	it("rescores both sides when the own goal itself is removed", () => {
		// Arrange
		const state = matchWithOwnGoal();

		// Act
		const next = removeEventAt(state, 1);

		// Assert
		expect(scoreLine(next.events)).toEqual([
			{ scored_by: "home-1", team: "home", home: 1, away: 0 },
			{ scored_by: "away-2", team: "away", home: 1, away: 1 },
		]);
		expect(next.scoreHome).toBe(1);
		expect(next.scoreAway).toBe(1);
	});

	it("keeps the own goal credit when a card is removed", () => {
		// Arrange
		let state = matchWithOwnGoal();
		state = toggleCardMode(state, "yellow");
		state = selectPlayer(state, { playerId: "home-2", side: "home" });
		state = confirmEntry(state);
		const cardIndex = state.events.length - 1;

		// Act
		const next = removeEventAt(state, cardIndex);

		// Assert
		expect(next.events).toHaveLength(3);
		expect(scoreLine(next.events)).toEqual(scoreLine(state.events.slice(0, 3)));
		expect(next.scoreHome).toBe(2);
		expect(next.scoreAway).toBe(1);
	});

	it("returns the same state for an out-of-range index", () => {
		// Arrange
		const state = matchWithOwnGoal();

		// Act
		const next = removeEventAt(state, 99);

		// Assert
		expect(next).toBe(state);
	});
});
