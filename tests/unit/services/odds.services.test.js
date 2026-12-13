/**
 * Unit tests for the odds service: which lineups are asked about, what
 * goes over the wire (never guests), failures degrade to "no odds", stale
 * answers are dropped, and a refused joker is saved again without it.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("#lib/services/api.services.js", () => ({ post }));

import {
	fetchOdds,
	JOKER_REJECTED_MESSAGE,
	loadOdds,
	saveGameWithJoker,
} from "../../../src/lib/services/odds.services.js";

const ODDS = { rated: true, chance: { home: 0.65, away: 0.35 }, joker: null };

afterEach(() => {
	post.mockReset();
	vi.restoreAllMocks();
});

describe("fetchOdds", () => {
	it("posts the real player ids and returns the data", async () => {
		// Arrange
		post.mockResolvedValue({ data: ODDS });

		// Act
		const odds = await fetchOdds(["a", "__guest__1"], ["b"]);

		// Assert
		expect(post).toHaveBeenCalledWith("/v1/games/odds", {
			home: ["a"],
			away: ["b"],
		});
		expect(odds).toEqual(ODDS);
	});

	it("does not ask for a lineup that cannot be rated", async () => {
		expect(await fetchOdds(["a", "b", "c"], ["d"])).toBeNull();
		expect(post).not.toHaveBeenCalled();
	});

	it("gives null when the API says the lineup is not rated", async () => {
		post.mockResolvedValue({ data: { rated: false, chance: null } });

		expect(await fetchOdds(["a"], ["b"])).toBeNull();
	});

	it("gives null instead of throwing when the request fails", async () => {
		post.mockRejectedValue(new Error("offline"));
		vi.spyOn(console, "error").mockImplementation(() => {});

		expect(await fetchOdds(["a"], ["b"])).toBeNull();
	});
});

describe("loadOdds", () => {
	it("reports the answer once", async () => {
		post.mockResolvedValue({ data: ODDS });
		const onSettled = vi.fn();

		loadOdds(["a"], ["b"], onSettled);
		await vi.waitFor(() => expect(onSettled).toHaveBeenCalledWith(ODDS));

		expect(onSettled).toHaveBeenCalledTimes(1);
	});

	it("ignores the answer of a request that was cancelled", async () => {
		// Arrange: the first request answers only after the second one
		let answerFirst;
		post.mockImplementationOnce(
			() => new Promise((resolve) => (answerFirst = resolve)),
		);
		post.mockResolvedValueOnce({ data: { ...ODDS, mode: "second" } });
		const onSettled = vi.fn();

		// Act: lineup changes, the first request is outrun
		const cancelFirst = loadOdds(["a"], ["b"], onSettled);
		cancelFirst();
		loadOdds(["a"], ["c"], onSettled);
		await vi.waitFor(() => expect(onSettled).toHaveBeenCalledTimes(1));
		answerFirst({ data: { ...ODDS, mode: "first" } });
		await new Promise((r) => setTimeout(r, 0));

		// Assert
		expect(onSettled).toHaveBeenCalledTimes(1);
		expect(onSettled.mock.calls[0][0].mode).toBe("second");
	});
});

describe("saveGameWithJoker", () => {
	const body = { mode: "2v2", score_home: 1, score_away: 2 };

	it("sends the game as is when no joker was drawn", async () => {
		post.mockResolvedValue({ data: { id: "g1" } });

		const result = await saveGameWithJoker(body, null);

		expect(post).toHaveBeenCalledWith("/v1/games", body);
		expect(result.jokerDropped).toBe(false);
	});

	it("adds the joker as { side, player_id }", async () => {
		post.mockResolvedValue({ data: { id: "g1" } });

		const result = await saveGameWithJoker(body, {
			side: "away",
			playerId: "lena",
		});

		expect(post).toHaveBeenCalledTimes(1);
		expect(post).toHaveBeenCalledWith("/v1/games", {
			...body,
			joker: { side: "away", player_id: "lena" },
		});
		expect(result).toEqual({ res: { data: { id: "g1" } }, jokerDropped: false });
	});

	it("saves again without the joker when the API refuses it", async () => {
		// Arrange
		post
			.mockRejectedValueOnce(new Error(JOKER_REJECTED_MESSAGE))
			.mockResolvedValueOnce({ data: { id: "g2" } });

		// Act
		const result = await saveGameWithJoker(body, { side: "away", playerId: "lena" });

		// Assert
		expect(post).toHaveBeenCalledTimes(2);
		expect(post.mock.calls[1]).toEqual(["/v1/games", body]);
		expect(result).toEqual({ res: { data: { id: "g2" } }, jokerDropped: true });
	});

	it("does not retry on any other error", async () => {
		post.mockRejectedValue(new Error("Internal Server Error"));

		await expect(
			saveGameWithJoker(body, { side: "away", playerId: "lena" }),
		).rejects.toThrow("Internal Server Error");
		expect(post).toHaveBeenCalledTimes(1);
	});
});
