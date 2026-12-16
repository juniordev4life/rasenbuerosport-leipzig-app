/**
 * Route test for /app/games/[id]: wiring of the scorer/assist correction.
 * The edit buttons exist only for players of the game and admins, the sheet
 * opens for the clicked goal, saving PATCHes the goal and replaces the game,
 * and a failed save keeps the sheet open.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { readable } from "svelte/store";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, patch, del } = vi.hoisted(() => ({
	get: vi.fn(),
	patch: vi.fn(),
	del: vi.fn(),
}));

vi.mock("@tolgee/svelte", () => ({
	getTranslate: () => ({
		t: readable((key, params) => (params ? `${key}(${Object.values(params).join("-")})` : key)),
	}),
}));
vi.mock("$app/navigation", () => ({ goto: vi.fn() }));
vi.mock("$app/state", () => ({
	page: { params: { id: "g1" }, url: new URL("http://localhost/app/games/g1") },
}));
vi.mock("#lib/services/api.services.js", () => ({ get, patch, del }));
vi.mock("#lib/services/teams.services.js", () => ({
	getTeamByName: vi.fn().mockResolvedValue(null),
}));
// Siblings that are irrelevant to the goal-credit wiring.
vi.mock("#lib/components/games/MatchDetailStatsNew.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchHeroNew.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchHighlightReel.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchKeyStatsNew.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchLineupsNew.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchPassCharacterCard.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchReporterAwaitingCard.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchReporterCardNew.svelte", () => ({ default: vi.fn() }));
vi.mock("#lib/components/games/MatchTeaserPlaceholder.svelte", () => ({ default: vi.fn() }));

import { user } from "#lib/stores/auth.stores.js";
import Page from "../../../../src/routes/app/games/[id]/+page.svelte";

const players = (team, ids) =>
	ids.map((id) => ({ player_id: id, team, profiles: { username: id.toUpperCase() } }));

function makeGame(overrides = {}) {
	return {
		id: "g1",
		pending: false,
		home_score: 1,
		away_score: 0,
		game_players: [...players("home", ["h1", "h2"]), ...players("away", ["a1", "a2"])],
		score_timeline: [{ home: 1, away: 0, team: "home", minute: 3, period: "regular" }],
		...overrides,
	};
}

async function renderPage(game = makeGame()) {
	get.mockResolvedValue({ data: game });
	render(Page);
}

const editButton = () =>
	screen.findByRole("button", { name: "game_detail.goal_credit.fill_in_aria(1:0)" });
const pick = (group, name) =>
	fireEvent.click(
		within(screen.getByRole("group", { name: `game_detail.goal_credit.${group}` })).getByRole("button", { name }),
	);
const queryEditButton = () =>
	screen.queryByRole("button", { name: "game_detail.goal_credit.fill_in_aria(1:0)" });

describe("/app/games/[id] goal credit wiring", () => {
	beforeEach(async () => {
		vi.clearAllMocks();
		user.set({ uid: "h1", role: "user" });
	});

	it("shows the edit button to a player of the game", async () => {
		await renderPage();

		expect(await editButton()).toBeInTheDocument();
	});

	it("shows the edit button to an admin who did not play", async () => {
		user.set({ uid: "boss", role: "admin" });

		await renderPage();

		expect(await editButton()).toBeInTheDocument();
	});

	it("hides the edit button from a signed-in user who did not play", async () => {
		user.set({ uid: "stranger", role: "user" });

		await renderPage();

		await waitFor(() => expect(get).toHaveBeenCalled());
		expect(queryEditButton()).not.toBeInTheDocument();
	});

	it("hides the edit button while the game is pending", async () => {
		await renderPage(makeGame({ pending: true }));

		await waitFor(() => expect(get).toHaveBeenCalled());
		expect(queryEditButton()).not.toBeInTheDocument();
	});

	it("opens the sheet for the clicked goal", async () => {
		await renderPage();

		await fireEvent.click(await editButton());

		expect(screen.getByRole("dialog", { name: "game_detail.goal_credit.title(1:0)" })).toBeInTheDocument();
		// Only the scoring side's players are offered.
		const scorer = within(screen.getByRole("group", { name: "game_detail.goal_credit.scorer" }));
		expect(scorer.getByRole("button", { name: "H1" })).toBeInTheDocument();
		expect(scorer.queryByRole("button", { name: "A1" })).not.toBeInTheDocument();
	});

	it("PATCHes the goal and replaces the game, then closes the sheet", async () => {
		const updated = makeGame({
			score_timeline: [{ home: 1, away: 0, team: "home", minute: 3, period: "regular", scored_by: "h1", assist_by: "h2" }],
		});
		patch.mockResolvedValue({ data: updated });
		await renderPage();
		await fireEvent.click(await editButton());

		await pick("scorer", "H1");
		await pick("assist", "H2");
		await fireEvent.click(screen.getByRole("button", { name: "game_detail.goal_credit.save" }));

		await waitFor(() =>
			expect(patch).toHaveBeenCalledWith("/v1/games/g1/goals", {
				goals: [{ index: 0, scored_by: "h1", assist_by: "h2" }],
			}),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
		// The replaced game is re-derived: the goal now offers "edit", not "fill in".
		expect(await screen.findByRole("button", { name: "game_detail.goal_credit.edit_aria(1:0)" })).toBeInTheDocument();
		expect(queryEditButton()).toBeNull();
		expect(screen.queryByText("game_detail.goal_credit.open_scorer")).toBeNull();
	});

	it("keeps the sheet open and shows an error when the save fails", async () => {
		const logged = vi.spyOn(console, "error").mockImplementation(() => {});
		patch.mockRejectedValue(new Error("422"));
		await renderPage();
		await fireEvent.click(await editButton());

		await pick("scorer", "H1");
		await fireEvent.click(screen.getByRole("button", { name: "game_detail.goal_credit.save" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("game_detail.goal_credit.error");
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		expect(logged).toHaveBeenCalledWith("Failed to save goal credit:", expect.any(Error));
		logged.mockRestore();
	});

	it("closes the sheet on cancel without calling the API", async () => {
		await renderPage();
		await fireEvent.click(await editButton());

		await fireEvent.click(screen.getByRole("button", { name: "game_detail.goal_credit.cancel" }));

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(patch).not.toHaveBeenCalled();
	});
});
