/**
 * Route test for the new-game wizard's joker handling, with the step
 * components replaced by stubs: odds are requested for the poster, a drawn
 * joker is cleared when the lineup changes or the user goes back to the
 * lobby, travels with the saved game (and is dropped again when the API
 * refuses it), and the rematch path asks for the joker before the live
 * step, but only when the lineup is eligible. Controller colours travel with
 * the saved game (never for guests or in 1v1), are remembered after a
 * successful save and prefill the next lineup.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { readable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get, post, goto, pageState } = vi.hoisted(() => ({
	get: vi.fn(),
	post: vi.fn(),
	goto: vi.fn(),
	pageState: { url: new URL("http://localhost/app/games/new") },
}));

vi.mock("@tolgee/svelte", () => ({
	getTranslate: () => ({ t: readable((key) => key) }),
}));
vi.mock("#lib/config/i18n.config.js", () => ({
	tolgee: { getLanguage: () => "de", on: vi.fn() },
}));
vi.mock("$app/navigation", () => ({ goto }));
vi.mock("$app/state", () => ({ page: pageState }));
vi.mock("#lib/services/api.services.js", () => ({ get, post }));
vi.mock("#lib/services/recording.services.js", () => ({
	fetchRecordingStatus: vi.fn().mockResolvedValue("recording"),
	requestRecordingAbort: vi.fn(),
	requestRecordingStart: vi.fn(),
	requestRecordingStop: vi.fn(),
}));
vi.mock("#lib/utils/onboarding.utils.js", () => ({
	ONBOARDING_KEYS: {},
	isOnboardingDone: () => true,
	runOnboardingTour: vi.fn(),
}));
vi.mock("#lib/components/games/PlayerLobbyStep.svelte", async () => ({
	default: (await import("./newGame/LobbyStub.svelte")).default,
}));
vi.mock("#lib/components/games/MatchPosterStep.svelte", async () => ({
	default: (await import("./newGame/PosterStub.svelte")).default,
}));
vi.mock("#lib/components/liveMatch/LiveMatchStep.svelte", async () => ({
	default: (await import("./newGame/LiveStub.svelte")).default,
}));
vi.mock("#lib/components/games/RematchJokerSheet.svelte", async () => ({
	default: (await import("./newGame/RematchSheetStub.svelte")).default,
}));
vi.mock("#lib/components/penaltyShootout/PenaltyStep.svelte", async () => ({
	default: (await import("./newGame/Empty.svelte")).default,
}));
vi.mock("#lib/components/ui/ConfirmDialog.svelte", async () => ({
	default: (await import("./newGame/Empty.svelte")).default,
}));
vi.mock("#lib/components/ui/SegmentedControl.svelte", async () => ({
	default: (await import("./newGame/Empty.svelte")).default,
}));

import NewGamePage from "../../../../src/routes/app/games/new/+page.svelte";

/** Odds with the away side (Lena & Mo) as underdog. */
const UNDERDOG_ODDS = {
	rated: true,
	mode: "2v1",
	chance: { home: 0.65, away: 0.35 },
	joker: {
		threshold: 0.4,
		weeklyLimit: 2,
		side: "away",
		remaining: { jay: 2, lena: 2, mo: 1 },
		preview: { win: 16, loss: -8, winWithJoker: 31, lossWithJoker: -17 },
	},
};

const BALANCED_ODDS = {
	...UNDERDOG_ODDS,
	chance: { home: 0.52, away: 0.48 },
	joker: { ...UNDERDOG_ODDS.joker, side: null, preview: null },
};

/** Routes `post` calls: odds endpoint and game save. */
function answer({ odds = UNDERDOG_ODDS, save = { data: { id: "g1" } } } = {}) {
	post.mockImplementation(async (endpoint) => {
		if (endpoint === "/v1/games/odds") {
			if (odds instanceof Error) throw odds;
			return { data: odds };
		}
		if (save instanceof Error) throw save;
		return save;
	});
}

const gameSaves = () => post.mock.calls.filter(([e]) => e === "/v1/games");
/** Waits for the button: the wizard shows a spinner until the players load. */
const click = async (name) =>
	fireEvent.click(await screen.findByRole("button", { name }));

/** Lobby with lineup A, then the poster. */
async function goToPoster(lineup = "lineup-a") {
	render(NewGamePage);
	await click(lineup);
	await click("to-poster");
}

beforeEach(() => {
	get.mockResolvedValue({ data: [] });
	answer();
	pageState.url = new URL("http://localhost/app/games/new");
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	vi.clearAllMocks();
	vi.restoreAllMocks();
});

describe("new game — odds on the poster", () => {
	it("asks for the odds of the lineup and hands them to the poster", async () => {
		// Act
		await goToPoster();

		// Assert
		await waitFor(() =>
			expect(screen.getByTestId("poster-odds")).toHaveTextContent("odds"),
		);
		expect(post).toHaveBeenCalledWith("/v1/games/odds", {
			home: ["jay"],
			away: ["lena", "mo"],
		});
	});

	it("hands the poster nothing when the odds request fails, kick-off still works", async () => {
		// Arrange
		answer({ odds: new Error("offline") });

		// Act
		await goToPoster();
		await waitFor(() => expect(post).toHaveBeenCalled());
		expect(screen.getByTestId("poster-odds")).toHaveTextContent("none");
		await click("anpfiff");

		// Assert
		expect(await screen.findByTestId("live")).toHaveTextContent("plain");
	});
});

describe("new game — joker lifecycle", () => {
	it("clears the joker when the user goes back to the lobby", async () => {
		// Arrange
		await goToPoster();
		await click("draw-joker");
		expect(screen.getByTestId("poster-joker")).toHaveTextContent("lena");

		// Act: back to the lobby and forward again with the same lineup
		await click("back");
		await click("to-poster");

		// Assert
		expect(screen.getByTestId("poster-joker")).toHaveTextContent("none");
	});

	it("clears the joker when the lineup changes", async () => {
		// Arrange
		await goToPoster();
		await click("draw-joker");
		await click("back");

		// Act: a different lineup
		await click("lineup-b");
		await click("to-poster");

		// Assert
		expect(screen.getByTestId("poster-joker")).toHaveTextContent("none");
	});

	it("marks the live step as a joker game and locks the joker in", async () => {
		// Arrange
		await goToPoster();
		await click("draw-joker");

		// Act
		await click("anpfiff");

		// Assert
		expect(await screen.findByTestId("live")).toHaveTextContent("joker");
	});
});

describe("new game — saving", () => {
	it("sends the joker as { side, player_id } with the game", async () => {
		// Arrange
		await goToPoster();
		await click("draw-joker");
		await click("anpfiff");

		// Act
		await click("end-match");

		// Assert
		await waitFor(() => expect(gameSaves()).toHaveLength(1));
		expect(gameSaves()[0][1]).toMatchObject({
			mode: "1v2",
			score_home: 1,
			score_away: 2,
			joker: { side: "away", player_id: "lena" },
		});
		expect(goto).toHaveBeenCalledWith("/app/games/g1");
	});

	it("sends no joker field when none was drawn", async () => {
		// Arrange
		await goToPoster();
		await click("anpfiff");

		// Act
		await click("end-match");

		// Assert
		await waitFor(() => expect(gameSaves()).toHaveLength(1));
		expect(gameSaves()[0][1]).not.toHaveProperty("joker");
	});

	it("saves again without the joker on 422 and tells the user on the detail page", async () => {
		// Arrange
		await goToPoster();
		await click("draw-joker");
		await click("anpfiff");
		post.mockImplementation(async (endpoint, body) => {
			if (endpoint === "/v1/games" && body.joker) {
				throw new Error("Joker not allowed");
			}
			return { data: { id: "g2" } };
		});

		// Act
		await click("end-match");

		// Assert
		await waitFor(() => expect(gameSaves()).toHaveLength(2));
		expect(gameSaves()[0][1].joker).toEqual({ side: "away", player_id: "lena" });
		expect(gameSaves()[1][1]).not.toHaveProperty("joker");
		expect(goto).toHaveBeenCalledWith("/app/games/g2?joker=refused");
	});
});

describe("new game — rematch", () => {
	const REMATCH =
		"http://localhost/app/games/new?hp=jay&ap=lena,mo&ht=Bayern&at=Real";

	it("asks for the joker before the live step when the lineup is eligible", async () => {
		// Arrange
		pageState.url = new URL(REMATCH);

		// Act
		render(NewGamePage);

		// Assert: sheet first, no live step yet
		expect(await screen.findByTestId("sheet")).toBeInTheDocument();
		expect(screen.queryByTestId("live")).not.toBeInTheDocument();

		// Act
		await click("sheet-draw");
		await click("sheet-anpfiff");

		// Assert
		expect(await screen.findByTestId("live")).toHaveTextContent("joker");
	});

	it("goes straight to the live step for a balanced lineup", async () => {
		// Arrange
		pageState.url = new URL(REMATCH);
		answer({ odds: BALANCED_ODDS });

		// Act
		render(NewGamePage);

		// Assert
		expect(await screen.findByTestId("live")).toHaveTextContent("plain");
		expect(screen.queryByTestId("sheet")).not.toBeInTheDocument();
	});

	it("goes straight to the live step when the odds cannot be loaded", async () => {
		// Arrange
		pageState.url = new URL(REMATCH);
		answer({ odds: new Error("offline") });

		// Act
		render(NewGamePage);

		// Assert
		expect(await screen.findByTestId("live")).toHaveTextContent("plain");
		expect(screen.queryByTestId("sheet")).not.toBeInTheDocument();
	});

	it("goes straight to the live step when nobody on the underdog side has a joker left", async () => {
		// Arrange
		pageState.url = new URL(REMATCH);
		answer({
			odds: {
				...UNDERDOG_ODDS,
				joker: { ...UNDERDOG_ODDS.joker, remaining: { jay: 2, lena: 0, mo: 0 } },
			},
		});

		// Act
		render(NewGamePage);

		// Assert
		expect(await screen.findByTestId("live")).toHaveTextContent("plain");
		expect(screen.queryByTestId("sheet")).not.toBeInTheDocument();
	});
});

describe("new game — controller colours", () => {
	const STORE = "rbl:controller-colors";
	const savedPlayers = () => gameSaves()[0][1].players;

	beforeEach(() => window.localStorage.clear());

	/** Lobby -> poster -> colours -> live -> save. */
	async function playWithColors(lineup = "lineup-a") {
		await goToPoster(lineup);
		await click("pick-colors");
		await click("anpfiff");
		await click("end-match");
		await waitFor(() => expect(gameSaves()).toHaveLength(1));
	}

	it("sends each player's colour with the game", async () => {
		await playWithColors();

		expect(savedPlayers()).toEqual([
			expect.objectContaining({ id: "jay", team: "home", controller_color: "yellow" }),
			expect.objectContaining({ id: "lena", team: "away", controller_color: "pink" }),
			expect.objectContaining({ id: "mo", team: "away", controller_color: "cyan" }),
		]);
	});

	it("sends no colour for guests and keeps the others", async () => {
		await playWithColors("lineup-guest");

		expect(savedPlayers().map((p) => p.id)).toEqual(["jay", "lena", "mo"]);
		expect(savedPlayers()[0].controller_color).toBe("yellow");
	});

	it("sends no colours in 1v1, even with remembered ones", async () => {
		window.localStorage.setItem(STORE, JSON.stringify({ jay: "yellow", lena: "pink" }));

		await goToPoster("lineup-b");
		await click("anpfiff");
		await click("end-match");
		await waitFor(() => expect(gameSaves()).toHaveLength(1));

		for (const p of savedPlayers()) expect(p).not.toHaveProperty("controller_color");
	});

	it("remembers the colours after a successful save", async () => {
		await playWithColors();

		expect(JSON.parse(window.localStorage.getItem(STORE))).toEqual({
			jay: "yellow",
			lena: "pink",
			mo: "cyan",
		});
	});

	it("remembers nothing when the save fails", async () => {
		answer({ save: new Error("offline") });

		await goToPoster();
		await click("pick-colors");
		await click("anpfiff");
		await click("end-match");
		await waitFor(() => expect(gameSaves()).toHaveLength(1));

		expect(window.localStorage.getItem(STORE)).toBeNull();
	});

	it("prefills the poster with this device's last colours for the lineup", async () => {
		window.localStorage.setItem(
			STORE,
			JSON.stringify({ jay: "purple", mo: "pink", zoe: "cyan" }),
		);

		await goToPoster();

		expect(JSON.parse(screen.getByTestId("poster-colors").textContent)).toEqual({
			jay: "purple",
			mo: "pink",
		});
	});
});
