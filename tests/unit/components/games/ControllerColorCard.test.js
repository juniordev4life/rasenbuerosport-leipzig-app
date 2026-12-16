/**
 * Component tests for the controller colour card on the match poster: one
 * group of colour toggles per real player, grouped by side, each swatch
 * labelled beyond colour (short name, holder initials or a check icon), a taken colour moves over,
 * tapping the own colour clears it, and the hint shows the count the poster
 * passes in.
 */

import { fireEvent, render, screen, within } from "@testing-library/svelte";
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

import ControllerColorCard from "../../../../src/lib/components/games/ControllerColorCard.svelte";

const ALL_PLAYERS = [
	{ id: "jay", username: "Jay" },
	{ id: "tobi", username: "Tobi" },
	{ id: "lena", username: "Lena" },
];

function renderCard(colors = {}, missing = 0) {
	return render(ControllerColorCard, {
		props: {
			homePlayers: ["jay", "tobi"],
			awayPlayers: ["lena", "__guest__1"],
			allPlayers: ALL_PLAYERS,
			colors,
			missing,
			hintId: "hint",
		},
	});
}

function group(name) {
	return screen.getByRole("group", {
		name: `new_game.controller.row_label(${name})`,
	});
}

describe("ControllerColorCard", () => {
	it("shows one colour group per real player, none for guests", () => {
		renderCard({}, 3);

		expect(screen.getAllByRole("group")).toHaveLength(3);
		expect(within(group("Jay")).getAllByRole("button")).toHaveLength(4);
		expect(screen.getByText("new_game.controller.missing(3)").id).toBe("hint");
	});

	it("labels every swatch in text, not only by colour", () => {
		renderCard({ jay: "pink" });

		const jay = within(group("Jay"));
		const lena = within(group("Lena"));
		const own = jay.getByRole("button", { name: "new_game.controller.color_pink" });
		expect(own.querySelector("svg")).not.toBeNull();
		expect(
			lena.getByRole("button", {
				name: "new_game.controller.color_taken(new_game.controller.color_pink-Jay)",
			}),
		).toHaveTextContent("JA");
		expect(
			lena.getByRole("button", { name: "new_game.controller.color_cyan" }),
		).toHaveTextContent("new_game.controller.short_cyan");
	});

	it("groups the players under their side", () => {
		renderCard();

		expect(screen.getByRole("heading", { name: "new_game.home" })).toBeTruthy();
		expect(screen.getByRole("heading", { name: "new_game.away" })).toBeTruthy();
	});

	it("marks a picked colour as checked", async () => {
		renderCard();

		const pink = within(group("Jay")).getByRole("button", {
			name: "new_game.controller.color_pink",
		});
		await fireEvent.click(pink);

		expect(pink.getAttribute("aria-pressed")).toBe("true");
	});

	it("moves a colour another player holds", async () => {
		renderCard({ jay: "pink" });

		await fireEvent.click(
			within(group("Lena")).getByRole("button", {
				name: "new_game.controller.color_taken(new_game.controller.color_pink-Jay)",
			}),
		);

		const jayPink = within(group("Jay")).getByRole("button", {
			name: "new_game.controller.color_taken(new_game.controller.color_pink-Lena)",
		});
		expect(jayPink.getAttribute("aria-pressed")).toBe("false");
	});

	it("clears the own colour on a second tap", async () => {
		renderCard({ jay: "cyan" });

		const cyan = within(group("Jay")).getByRole("button", {
			name: "new_game.controller.color_cyan",
		});
		await fireEvent.click(cyan);

		expect(cyan.getAttribute("aria-pressed")).toBe("false");
	});

	it("confirms once everybody has a colour", () => {
		renderCard({ jay: "yellow", tobi: "purple", lena: "cyan" });

		expect(screen.getByText("new_game.controller.complete")).toBeTruthy();
	});
});
