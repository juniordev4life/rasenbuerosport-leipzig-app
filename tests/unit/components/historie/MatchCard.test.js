/**
 * Component test for the history card's joker marker: a game that
 * carries a `joker_side` shows the "×2 Joker" chip, others do not.
 */

import { render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tolgee/svelte", async () => {
	const { readable } = await import("svelte/store");
	return { getTranslate: () => ({ t: readable((key) => key) }) };
});

import MatchCard from "../../../../src/lib/components/historie/MatchCard.svelte";

const game = {
	id: "g1",
	mode: "2v2",
	score_home: 1,
	score_away: 2,
	played_at: new Date().toISOString(),
	game_players: [
		{ player_id: "me", team: "home", profiles: { username: "Me" } },
		{ player_id: "flo", team: "away", profiles: { username: "Flo" } },
	],
};

describe("MatchCard joker marker", () => {
	it("shows the ×2 marker for a joker game", () => {
		render(MatchCard, { game: { ...game, joker_side: "away" }, currentUserId: "me" });

		expect(screen.getByText("new_game.joker.marker")).toBeInTheDocument();
	});

	it("shows no marker for a normal game", () => {
		render(MatchCard, { game: { ...game, joker_side: null }, currentUserId: "me" });

		expect(screen.queryByText("new_game.joker.marker")).not.toBeInTheDocument();
	});
});
