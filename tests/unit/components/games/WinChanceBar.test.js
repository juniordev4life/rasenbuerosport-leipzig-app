/**
 * Component test for the win chance bar: percentages as text, a spoken
 * label on the bar, and a line that names the underdog or calls the game
 * balanced.
 */

import { render, screen } from "@testing-library/svelte";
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

import WinChanceBar from "../../../../src/lib/components/games/WinChanceBar.svelte";

const underdog = {
	chance: { home: 0.652, away: 0.348 },
	joker: { side: "away" },
};

describe("WinChanceBar", () => {
	it("shows both percentages as text", () => {
		// Arrange + Act
		render(WinChanceBar, { odds: underdog, homeNames: ["Jay"], awayNames: ["Lena"] });

		// Assert
		expect(screen.getByText("65 %")).toBeInTheDocument();
		expect(screen.getByText("35 %")).toBeInTheDocument();
		expect(screen.getByText("new_game.home")).toBeInTheDocument();
		expect(screen.getByText("new_game.away")).toBeInTheDocument();
	});

	it("gives the bar an image role with a spoken label", () => {
		render(WinChanceBar, { odds: underdog });

		expect(
			screen.getByRole("img", { name: "new_game.odds.bar_label(65-35)" }),
		).toBeInTheDocument();
	});

	it("names a single underdog in the singular", () => {
		render(WinChanceBar, { odds: underdog, awayNames: ["Lena"] });

		expect(screen.getByText("new_game.odds.underdog_one(Lena)")).toBeInTheDocument();
	});

	it("names a duo of underdogs in the plural", () => {
		render(WinChanceBar, { odds: underdog, awayNames: ["Lena", "Mo"] });

		expect(
			screen.getByText("new_game.odds.underdog_many(Lena & Mo)"),
		).toBeInTheDocument();
	});

	it("calls the game balanced when no side is the underdog", () => {
		render(WinChanceBar, {
			odds: { chance: { home: 0.52, away: 0.48 }, joker: { side: null } },
		});

		expect(screen.getByText("new_game.odds.balanced")).toBeInTheDocument();
		expect(screen.getByText("52 %")).toBeInTheDocument();
	});
});
