/**
 * Component tests for the edit buttons in the match timeline: only goals
 * in `editable` get one, an open goal reads "Schütze offen" with a
 * "Nachtragen" button, and the hint counts the open goals.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tolgee/svelte", async () => {
	const { readable } = await import("svelte/store");
	return {
		getTranslate: () => ({
			t: readable((key, params) => (params ? `${key}(${Object.values(params).join("-")})` : key)),
		}),
	};
});

import MatchTimelineNew from "../../../../src/lib/components/games/MatchTimelineNew.svelte";
import { editableGoals } from "../../../../src/lib/utils/goalCredit.utils.js";

const PLAYERS = [
	{ player_id: "h1", team: "home", profiles: { username: "Anna" } },
	{ player_id: "h2", team: "home", profiles: { username: "Ben" } },
	{ player_id: "a1", team: "away", profiles: { username: "Cem" } },
	{ player_id: "a2", team: "away", profiles: { username: "Dana" } },
];

const TIMELINE = [
	{ home: 1, away: 0, team: "home", minute: 10, period: "regular", scored_by: "h1" },
	{ home: 1, away: 1, team: "away", minute: 20, period: "regular" },
];

function renderTimeline(props = {}) {
	return render(MatchTimelineNew, { timeline: TIMELINE, gamePlayers: PLAYERS, ...props });
}

describe("MatchTimelineNew — goal credit", () => {
	it("shows no edit buttons without editable goals", () => {
		renderTimeline();
		expect(screen.queryByRole("button")).toBeNull();
		expect(screen.getByText("?")).toBeInTheDocument();
	});

	it("offers Bearbeiten for a credited goal and Nachtragen for an open one", async () => {
		const onEditGoal = vi.fn();
		renderTimeline({ editable: editableGoals(TIMELINE, PLAYERS), onEditGoal });

		const fill = screen.getByRole("button", { name: "game_detail.goal_credit.fill_in_aria(1:1)" });
		expect(fill).toHaveTextContent("game_detail.goal_credit.fill_in");
		expect(screen.getByText("game_detail.goal_credit.open_scorer")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "game_detail.goal_credit.edit_aria(1:0)" })).toHaveTextContent(
			"game_detail.goal_credit.edit",
		);

		await fireEvent.click(fill);
		expect(onEditGoal).toHaveBeenCalledWith(1);
	});

	it("counts the open goals in a hint", () => {
		renderTimeline({ editable: editableGoals(TIMELINE, PLAYERS), onEditGoal: vi.fn() });
		expect(screen.getByRole("status")).toHaveTextContent("game_detail.goal_credit.open_hint(1)");
	});

	it("keeps an extra-time goal in the column of the side that scored it", () => {
		const timeline = [
			{ home: 1, away: 0, team: "home", minute: 10, period: "regular", scored_by: "h1" },
			{ home: 1, away: 1, team: "away", minute: 80, period: "regular", scored_by: "a1" },
			{ home: 1, away: 2, team: "away", minute: 100, period: "extra_time" },
		];
		const { container } = renderTimeline({ timeline, editable: editableGoals(timeline, PLAYERS), onEditGoal: vi.fn() });

		const row = screen.getByRole("button", { name: "game_detail.goal_credit.fill_in_aria(1:2)" }).closest("li");
		expect(row).toHaveClass("away");
		expect(container.querySelectorAll("li.event.home")).toHaveLength(1);
	});

	it("keeps counting into extra time for a goal without team", () => {
		const timeline = [
			{ home: 1, away: 0, minute: 10, period: "regular", scored_by: "h1" },
			{ home: 1, away: 1, minute: 80, period: "regular", scored_by: "a1" },
			{ home: 1, away: 2, minute: 100, period: "extra_time" },
		];
		const { container } = renderTimeline({ timeline, editable: editableGoals(timeline, PLAYERS), onEditGoal: vi.fn() });

		const row = screen.getByRole("button", { name: "game_detail.goal_credit.fill_in_aria(1:2)" }).closest("li");
		expect(row).toHaveClass("away");
		expect(container.querySelectorAll("li.event.home")).toHaveLength(1);
	});
});
