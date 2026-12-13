/**
 * Component tests for the underdog joker card: it exists only when the
 * API names an underdog side, the draw flow (who draws, the partner
 * confirms, a single player is done at once), undo, the used-up state
 * and the players without a joker left.
 */

import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tolgee/svelte", async () => {
	const { readable } = await import("svelte/store");
	return {
		getTranslate: () => ({
			t: readable((key, params) =>
				params ? `${key}(${Object.values(params).join("-")})` : key,
			),
		}),
	};
});

import JokerCard from "../../../../src/lib/components/games/JokerCard.svelte";

const ALL_PLAYERS = [
	{ id: "jay", username: "Jay" },
	{ id: "tobi", username: "Tobi" },
	{ id: "lena", username: "Lena" },
	{ id: "mo", username: "Mo" },
];

/** Odds answer: away (Lena, Mo) is the underdog unless `joker` says otherwise. */
function oddsWith(joker = {}) {
	return {
		rated: true,
		mode: "2v2",
		chance: { home: 0.65, away: 0.35 },
		joker: {
			threshold: 0.4,
			weeklyLimit: 2,
			side: "away",
			remaining: { jay: 2, tobi: 2, lena: 2, mo: 1 },
			preview: { win: 16, loss: -8, winWithJoker: 31, lossWithJoker: -17 },
			...joker,
		},
	};
}

function renderCard({ odds = oddsWith(), home = ["jay", "tobi"], away = ["lena", "mo"], joker = null } = {}) {
	return render(JokerCard, {
		odds,
		homePlayers: home,
		awayPlayers: away,
		allPlayers: ALL_PLAYERS,
		joker,
	});
}

const button = (name) => screen.getByRole("button", { name });

describe("JokerCard — offer", () => {
	it("is absent for a balanced game", () => {
		renderCard({ odds: oddsWith({ side: null, preview: null }) });

		expect(screen.queryByTestId("joker-card")).not.toBeInTheDocument();
	});

	it("is absent when the odds are missing (API down)", () => {
		renderCard({ odds: null });

		expect(screen.queryByTestId("joker-card")).not.toBeInTheDocument();
	});

	it("names the underdogs, previews the ELO and shows each player's jokers", () => {
		// Arrange + Act
		renderCard();

		// Assert
		expect(screen.getByText("new_game.joker.title")).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.subtitle(Lena & Mo-35)")).toBeInTheDocument();
		expect(screen.getByText("+31", { exact: false })).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.preview_instead(+16)")).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.preview_instead(−8)")).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.remaining(2-2)")).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.remaining(1-2)")).toBeInTheDocument();
	});

	it("announces changes through a polite live region", () => {
		renderCard();

		expect(screen.getByTestId("joker-card")).toHaveAttribute("aria-live", "polite");
	});
});

describe("JokerCard — duo draws with partner confirmation", () => {
	it("asks who draws, then lets the partner confirm", async () => {
		// Arrange
		renderCard();

		// Act
		await fireEvent.click(button("new_game.joker.draw"));
		expect(screen.getByText("new_game.joker.who_title")).toBeInTheDocument();
		await fireEvent.click(button(/Lena/));

		// Assert: the partner (Mo) is asked, nothing is drawn yet
		expect(screen.getByText("new_game.joker.confirm_title(Mo)")).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.confirm_hint(Lena)")).toBeInTheDocument();
		expect(screen.queryByText("new_game.joker.drawn_title")).not.toBeInTheDocument();

		// Act
		await fireEvent.click(button("new_game.joker.confirm_yes"));

		// Assert
		expect(screen.getByText("new_game.joker.drawn_title")).toBeInTheDocument();
		expect(
			screen.getByText("new_game.joker.drawn_text_many(Lena & Mo-Jay & Tobi)"),
		).toBeInTheDocument();
		expect(screen.getByText(/new_game\.joker\.drawn_left\(Lena-1\)/)).toBeInTheDocument();
	});

	it("goes back to the offer when the partner says no", async () => {
		// Arrange
		renderCard();
		await fireEvent.click(button("new_game.joker.draw"));
		await fireEvent.click(button(/Lena/));

		// Act
		await fireEvent.click(button("new_game.joker.confirm_no"));

		// Assert
		expect(screen.queryByText("new_game.joker.drawn_title")).not.toBeInTheDocument();
		expect(button("new_game.joker.draw")).toBeInTheDocument();
	});

	it("disables a player without a joker left, and lets the other one draw", async () => {
		// Arrange: Mo has none left
		renderCard({ odds: oddsWith({ remaining: { lena: 1, mo: 0 } }) });

		// Act
		await fireEvent.click(button("new_game.joker.draw"));

		// Assert
		expect(button("new_game.joker.who_option_none(Mo-0)")).toBeDisabled();
		expect(button("new_game.joker.who_option(Lena-1)")).toBeEnabled();

		// Act: Lena draws, Mo confirms although he has no joker
		await fireEvent.click(button("new_game.joker.who_option(Lena-1)"));
		await fireEvent.click(button("new_game.joker.confirm_yes"));

		// Assert
		expect(screen.getByText("new_game.joker.drawn_title")).toBeInTheDocument();
	});

	it("can be cancelled while choosing who draws", async () => {
		renderCard();
		await fireEvent.click(button("new_game.joker.draw"));

		await fireEvent.click(button("new_game.cancel"));

		expect(button("new_game.joker.draw")).toBeInTheDocument();
	});
});

describe("JokerCard — undo", () => {
	it("takes the joker back and offers it again", async () => {
		// Arrange: Lena already drew
		renderCard({ joker: { side: "away", playerId: "lena" } });
		expect(screen.getByText("new_game.joker.drawn_title")).toBeInTheDocument();

		// Act
		await fireEvent.click(button("new_game.joker.undo"));

		// Assert
		expect(screen.queryByText("new_game.joker.drawn_title")).not.toBeInTheDocument();
		expect(button("new_game.joker.draw")).toBeInTheDocument();
	});
});

describe("JokerCard — single underdog player", () => {
	it("is done after one tap, without a partner step", async () => {
		// Arrange: 2v1, Lena alone on the away side
		renderCard({ away: ["lena"] });

		// Act
		await fireEvent.click(button("new_game.joker.draw"));

		// Assert
		expect(screen.queryByText("new_game.joker.who_title")).not.toBeInTheDocument();
		expect(screen.queryByText(/confirm_title/)).not.toBeInTheDocument();
		expect(screen.getByText("new_game.joker.drawn_title")).toBeInTheDocument();
		expect(
			screen.getByText("new_game.joker.drawn_text_one(Lena-Jay & Tobi)"),
		).toBeInTheDocument();
	});

	it("treats a guest partner like no partner: guests cannot confirm", async () => {
		renderCard({ away: ["lena", "__guest__1"] });

		await fireEvent.click(button("new_game.joker.draw"));

		expect(screen.getByText("new_game.joker.drawn_title")).toBeInTheDocument();
	});
});

describe("JokerCard — used up", () => {
	it("shows the grey used-up card instead of the offer", () => {
		// Arrange + Act
		renderCard({ odds: oddsWith({ remaining: { lena: 0, mo: 0 } }) });

		// Assert
		expect(screen.getByText("new_game.joker.used_up_title")).toBeInTheDocument();
		expect(screen.getByText("new_game.joker.used_up_hint(Lena & Mo)")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "new_game.joker.draw" })).not.toBeInTheDocument();
	});
});
