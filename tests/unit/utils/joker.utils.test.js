/**
 * Unit tests for the joker helpers: the rounded win chance, the signed
 * ELO labels and what the joker card derives from an odds answer.
 */

import { describe, expect, it } from "vitest";

import {
	chancePercent,
	formatElo,
	isRateableLineup,
	jokerOffer,
	realPlayerIds,
} from "../../../src/lib/utils/joker.utils.js";

/** An odds answer with the away side as underdog. */
function oddsWith(joker) {
	return {
		rated: true,
		chance: { home: 0.652, away: 0.348 },
		joker: {
			threshold: 0.4,
			weeklyLimit: 2,
			side: "away",
			remaining: { lena: 2, mo: 1 },
			preview: { win: 16, loss: -8, winWithJoker: 31, lossWithJoker: -17 },
			...joker,
		},
	};
}

describe("chancePercent", () => {
	it("rounds home and lets away take the rest, so they add up to 100", () => {
		expect(chancePercent({ home: 0.652, away: 0.348 })).toEqual({
			home: 65,
			away: 35,
		});
		expect(chancePercent({ home: 0.505, away: 0.495 })).toEqual({
			home: 51,
			away: 49,
		});
	});
});

describe("formatElo", () => {
	it("signs the number and uses a real minus sign", () => {
		expect(formatElo(31)).toBe("+31");
		expect(formatElo(-17)).toBe("−17");
	});
});

describe("jokerOffer", () => {
	it("is null for a balanced game, an unrated lineup or no answer", () => {
		expect(jokerOffer(oddsWith({ side: null }), ["jay"], ["lena"])).toBeNull();
		expect(jokerOffer(null, ["jay"], ["lena"])).toBeNull();
		expect(jokerOffer({ rated: true, chance: {}, joker: null }, [], [])).toBeNull();
	});

	it("lists the real players of the underdog side with their remaining jokers", () => {
		// Act
		const offer = jokerOffer(oddsWith({}), ["jay", "tobi"], ["lena", "mo"]);

		// Assert
		expect(offer.side).toBe("away");
		expect(offer.candidates).toEqual([
			{ id: "lena", remaining: 2 },
			{ id: "mo", remaining: 1 },
		]);
		expect(offer.usedUp).toBe(false);
		expect(offer.preview.winWithJoker).toBe(31);
	});

	it("leaves guests out and treats a missing count as no joker", () => {
		const offer = jokerOffer(oddsWith({}), ["jay"], ["lena", "__guest__1"]);

		expect(offer.candidates.map((c) => c.id)).toEqual(["lena"]);
		expect(
			jokerOffer(oddsWith({ remaining: {} }), ["jay"], ["lena"]).candidates[0]
				.remaining,
		).toBe(0);
	});

	it("is used up once nobody on the side has a joker left", () => {
		const offer = jokerOffer(
			oddsWith({ remaining: { lena: 0, mo: 0 } }),
			["jay"],
			["lena", "mo"],
		);

		expect(offer.usedUp).toBe(true);
	});
});

describe("isRateableLineup", () => {
	it.each([
		[["a"], ["b"], true],
		[["a", "b"], ["c", "d"], true],
		[["a", "__guest__1"], ["c"], true],
		[["a", "b", "c"], ["d"], false],
		[["__guest__1"], ["d"], false],
		[[], ["d"], false],
	])("%j vs %j is %s", (home, away, expected) => {
		expect(isRateableLineup(home, away)).toBe(expected);
	});
});

describe("realPlayerIds", () => {
	it("drops guests", () => {
		expect(realPlayerIds(["a", "__guest__2"])).toEqual(["a"]);
	});
});
