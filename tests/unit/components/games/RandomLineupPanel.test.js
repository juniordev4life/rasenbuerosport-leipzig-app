/**
 * Component tests for the lobby's "Zufall" mode: pick who is in, draw,
 * re-draw, adjust, and the guards around the participant count.
 */

import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tolgee/svelte", async () => {
	const { readable } = await import("svelte/store");
	return {
		getTranslate: () => ({
			t: readable((key) => key),
		}),
	};
});

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("#lib/services/api.services.js", () => ({ post }));

import RandomLineupPanel from "../../../../src/lib/components/games/RandomLineupPanel.svelte";

const players = ["Jay", "Lena", "Tobi", "Mo", "Sophie", "Kalle", "Anni", "Deniz", "Paul", "Vic"].map(
	(username) => ({ id: username.toLowerCase(), username, avatar_url: null }),
);

function renderPanel(props = {}) {
	const handlers = { onNext: vi.fn(), onCancel: vi.fn(), onAdjust: vi.fn() };
	render(RandomLineupPanel, { players, ...handlers, ...props });
	return handlers;
}

const drawButton = () => screen.getByRole("button", { name: /new_game.lobby.random.draw/ });
/** Names on one side of the result, without the avatars' initials. */
const sideNames = (side) =>
	[...screen.getByTestId(`random-${side}`).querySelectorAll(".member-name")].map(
		(el) => el.textContent.trim(),
	);

function reduceMotion(reduce) {
	vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
		matches: reduce,
		media: query,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	}));
}

beforeEach(() => {
	reduceMotion(true);
	// By default the odds endpoint is down, which must change nothing.
	post.mockReset();
	post.mockRejectedValue(new Error("offline"));
	vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe("RandomLineupPanel — picking", () => {
	it("keeps the draw locked until two players are in", async () => {
		// Arrange
		renderPanel();

		// Act + Assert
		expect(drawButton()).toBeDisabled();
		await fireEvent.click(screen.getByRole("button", { name: "Jay" }));
		expect(drawButton()).toBeDisabled();
		await fireEvent.click(screen.getByRole("button", { name: "Lena" }));
		expect(drawButton()).toBeEnabled();
	});

	it("toggles a player in and out", async () => {
		// Arrange
		renderPanel();
		const jay = screen.getByRole("button", { name: "Jay" });

		// Act + Assert
		await fireEvent.click(jay);
		expect(jay).toHaveAttribute("aria-pressed", "true");
		await fireEvent.click(jay);
		expect(jay).toHaveAttribute("aria-pressed", "false");
	});

	it("offers two guest tiles after the players", () => {
		// Arrange + Act
		renderPanel();

		// Assert
		const labels = within(document.querySelector('[data-onboarding="lobby-pool"]'))
			.getAllByRole("button")
			.map((b) => b.getAttribute("aria-label"));
		expect(labels.slice(-2)).toEqual([
			"new_game.lobby.random.guest_n",
			"new_game.lobby.random.guest_n",
		]);
	});

	it("locks the remaining tiles once all ten places are taken", () => {
		// Arrange + Act
		renderPanel({ participants: players.map((p) => p.id) });

		// Assert
		const guests = screen.getAllByRole("button", { name: "new_game.lobby.random.guest_n" });
		for (const guest of guests) expect(guest).toBeDisabled();
		expect(screen.getByRole("button", { name: "Jay" })).toBeEnabled();
		expect(screen.getByText("new_game.lobby.random.hint_full")).toBeInTheDocument();
	});

	it("explains an odd count", () => {
		// Arrange + Act
		renderPanel({ participants: ["jay", "lena", "tobi"] });

		// Assert
		expect(screen.getByText("2:1")).toBeInTheDocument();
		expect(screen.getByText("new_game.lobby.random.hint_odd")).toBeInTheDocument();
	});
});

describe("RandomLineupPanel — drawing", () => {
	it("splits every participant onto a side", async () => {
		// Arrange
		renderPanel({ participants: ["jay", "lena", "tobi", "mo", "sophie"] });

		// Act
		await fireEvent.click(drawButton());

		// Assert
		const home = sideNames("home");
		const away = sideNames("away");
		expect([...home, ...away].sort()).toEqual(["Jay", "Lena", "Mo", "Sophie", "Tobi"]);
		expect([home.length, away.length].sort()).toEqual([2, 3]);
	});

	it("shows the shuffle first when motion is allowed", async () => {
		// Arrange
		reduceMotion(false);
		vi.useFakeTimers();
		renderPanel({ participants: ["jay", "lena"] });

		// Act
		await fireEvent.click(drawButton());

		// Assert
		expect(screen.getByText("new_game.lobby.random.drawing")).toBeInTheDocument();
		await vi.advanceTimersByTimeAsync(600);
		expect(screen.queryByText("new_game.lobby.random.drawing")).not.toBeInTheDocument();
		expect(screen.getByText("new_game.lobby.random.result_title")).toBeInTheDocument();
	});

	it("changes the home side on every re-draw", async () => {
		// Arrange
		renderPanel({ participants: ["jay", "lena", "tobi", "mo"] });
		await fireEvent.click(drawButton());

		for (let i = 0; i < 10; i++) {
			const before = sideNames("home").sort();

			// Act
			await fireEvent.click(screen.getByRole("button", { name: /new_game.lobby.random.redraw/ }));

			// Assert
			expect(sideNames("home").sort()).not.toEqual(before);
		}
	});

	it("never puts both guests on one side", async () => {
		// Arrange
		renderPanel({ participants: ["jay", "__guest__1", "__guest__2"] });

		// Act
		await fireEvent.click(drawButton());

		// Assert
		expect(sideNames("home").filter((n) => n === "new_game.guest")).toHaveLength(1);
		expect(sideNames("away").filter((n) => n === "new_game.guest")).toHaveLength(1);
	});

	it("announces the result to screen readers", async () => {
		// Arrange
		renderPanel({ participants: ["jay", "lena"] });

		// Act
		await fireEvent.click(drawButton());

		// Assert
		const live = document.querySelector('[aria-live="polite"]');
		expect(live).toHaveTextContent("new_game.lobby.random.announce");
	});
});

describe("RandomLineupPanel — after the draw", () => {
	it("opens on the result when the sides are already filled", () => {
		// Arrange + Act: e.g. back from the poster step.
		renderPanel({ participants: ["jay", "lena"], homePlayers: ["jay"], awayPlayers: ["lena"] });

		// Assert
		expect(sideNames("home")).toEqual(["Jay"]);
		expect(sideNames("away")).toEqual(["Lena"]);
	});

	it("keeps the result card off the global .result marker class", () => {
		// Arrange + Act
		renderPanel({ participants: ["jay", "lena"], homePlayers: ["jay"], awayPlayers: ["lena"] });

		// Assert: app.css sizes `.result` (the S/U/N marker) to 26×26 px,
		// which squeezed the whole card when it shared the name.
		const card = screen.getByTestId("random-home").closest("section");
		expect(card).toHaveClass("draw-result");
		expect(card).not.toHaveClass("result");
	});

	it("hands over to manual mode via Anpassen", async () => {
		// Arrange
		const { onAdjust } = renderPanel({ participants: ["jay", "lena"], homePlayers: ["jay"], awayPlayers: ["lena"] });

		// Act
		await fireEvent.click(screen.getByRole("button", { name: "new_game.lobby.random.adjust" }));

		// Assert
		expect(onAdjust).toHaveBeenCalledOnce();
	});

	it("goes back to the pick with the participants kept", async () => {
		// Arrange
		renderPanel({ participants: ["jay", "lena"], homePlayers: ["jay"], awayPlayers: ["lena"] });

		// Act
		await fireEvent.click(screen.getByRole("button", { name: "new_game.lobby.random.back_to_pool" }));

		// Assert
		expect(screen.getByRole("button", { name: "Jay" })).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByRole("button", { name: "Lena" })).toHaveAttribute("aria-pressed", "true");
		expect(drawButton()).toBeEnabled();
	});

	it("continues to the next step", async () => {
		// Arrange
		const { onNext } = renderPanel({ participants: ["jay", "lena"], homePlayers: ["jay"], awayPlayers: ["lena"] });

		// Act
		await fireEvent.click(screen.getByRole("button", { name: /new_game.next/ }));

		// Assert
		expect(onNext).toHaveBeenCalledOnce();
	});
});

describe("RandomLineupPanel — win chance of the draw", () => {
	/** Picks four players and draws. */
	async function drawFour() {
		renderPanel();
		for (const name of ["Jay", "Lena", "Tobi", "Mo"]) {
			await fireEvent.click(screen.getByRole("button", { name }));
		}
		await fireEvent.click(drawButton());
	}

	it("shows the win chance bar under the drawn sides, without a joker card", async () => {
		// Arrange
		post.mockResolvedValue({
			data: {
				rated: true,
				chance: { home: 0.35, away: 0.65 },
				joker: { side: "home", remaining: {}, preview: null },
			},
		});

		// Act
		await drawFour();

		// Assert
		expect(await screen.findByTestId("win-chance")).toBeInTheDocument();
		expect(screen.queryByTestId("joker-card")).not.toBeInTheDocument();
		expect(post).toHaveBeenCalledWith(
			"/v1/games/odds",
			expect.objectContaining({ home: expect.any(Array), away: expect.any(Array) }),
		);
	});

	it("shows no bar when the odds cannot be loaded, the draw still works", async () => {
		// Act
		await drawFour();

		// Assert
		expect(await screen.findByTestId("random-home")).toBeInTheDocument();
		expect(screen.queryByTestId("win-chance")).not.toBeInTheDocument();
	});

	it("asks again for the new sides after a re-draw", async () => {
		// Arrange
		await drawFour();
		await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1));

		// Act
		await fireEvent.click(
			screen.getByRole("button", { name: /new_game.lobby.random.redraw/ }),
		);

		// Assert
		await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2));
	});
});
