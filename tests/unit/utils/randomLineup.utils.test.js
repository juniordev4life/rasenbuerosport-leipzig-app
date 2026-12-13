import { describe, expect, it } from "vitest";
import {
	drawRandomSides,
	lineupSizes,
	POOL_GUEST_IDS,
	SIDE_GUEST_IDS,
	toPoolIds,
} from "$lib/utils/randomLineup.utils.js";

const players = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

/** Deterministic RNG (mulberry32) so a failing seed can be replayed. */
function seeded(seed) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

describe("lineupSizes", () => {
	it.each([
		[2, { big: 1, small: 1 }],
		[3, { big: 2, small: 1 }],
		[4, { big: 2, small: 2 }],
		[5, { big: 3, small: 2 }],
		[10, { big: 5, small: 5 }],
	])("splits %i players into %o", (count, expected) => {
		// Act + Assert
		expect(lineupSizes(count)).toEqual(expected);
	});

	it.each([0, 1, 11])("returns null for %i players", (count) => {
		// Act + Assert
		expect(lineupSizes(count)).toBeNull();
	});
});

describe("toPoolIds", () => {
	it("maps side guests back to pool guests and keeps players", () => {
		// Act
		const ids = toPoolIds(["jay", SIDE_GUEST_IDS.away, SIDE_GUEST_IDS.home]);

		// Assert
		expect(ids).toEqual(["jay", POOL_GUEST_IDS[1], POOL_GUEST_IDS[0]]);
	});
});

describe("drawRandomSides", () => {
	it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])(
		"puts each of %i participants on exactly one side, sized ceil/floor",
		(n) => {
			// Arrange
			const ids = players(n);

			// Act
			const { home, away } = drawRandomSides(ids, { random: seeded(n) });

			// Assert
			expect([...home, ...away].sort()).toEqual([...ids].sort());
			expect([home.length, away.length].sort()).toEqual(
				[Math.ceil(n / 2), Math.floor(n / 2)].sort(),
			);
		},
	);

	it.each([1, 11])("refuses %i participants", (n) => {
		// Act + Assert
		expect(drawRandomSides(players(n))).toBeNull();
	});

	it("never puts both guests on one side and maps them to side ids", () => {
		// Arrange
		const ids = ["p1", ...POOL_GUEST_IDS];

		for (let seed = 1; seed <= 200; seed++) {
			// Act
			const { home, away } = drawRandomSides(ids, { random: seeded(seed) });

			// Assert
			expect(home.filter((id) => id === SIDE_GUEST_IDS.home)).toHaveLength(1);
			expect(away.filter((id) => id === SIDE_GUEST_IDS.away)).toHaveLength(1);
			expect([...home, ...away]).not.toContain(POOL_GUEST_IDS[0]);
			expect([...home, ...away]).not.toContain(POOL_GUEST_IDS[1]);
		}
	});

	it("gives the extra player of an odd count to either side", () => {
		// Arrange
		const random = seeded(7);
		let homeBigger = 0;

		// Act
		for (let i = 0; i < 400; i++) {
			const { home } = drawRandomSides(players(5), { random });
			if (home.length === 3) homeBigger++;
		}

		// Assert: about half, well clear of "always" or "never".
		expect(homeBigger).toBeGreaterThan(140);
		expect(homeBigger).toBeLessThan(260);
	});

	it("differs from the previous draw on a re-roll", () => {
		// Arrange
		const random = seeded(42);
		let previous = drawRandomSides(players(4), { random });

		for (let i = 0; i < 100; i++) {
			// Act
			const next = drawRandomSides(players(4), {
				previousHome: previous.home,
				random,
			});

			// Assert
			expect([...next.home].sort()).not.toEqual([...previous.home].sort());
			previous = next;
		}
	});

	it("re-rolls a 1v1 by swapping the sides", () => {
		// Arrange
		const random = seeded(3);

		// Act
		const next = drawRandomSides(["a", "b"], { previousHome: ["a"], random });

		// Assert
		expect(next).toEqual({ home: ["b"], away: ["a"] });
	});

	it("changes a player on re-roll even when two guests are in", () => {
		// Arrange
		const random = seeded(9);
		const first = drawRandomSides(["jay", "lena", ...POOL_GUEST_IDS], {
			random,
		});

		// Act
		const next = drawRandomSides(["jay", "lena", ...POOL_GUEST_IDS], {
			previousHome: first.home,
			random,
		});

		// Assert: the guest on home is always __guest__home, so the players differ.
		expect(next.home.filter((id) => !id.startsWith("__guest__"))).not.toEqual(
			first.home.filter((id) => !id.startsWith("__guest__")),
		);
	});

	it("draws every 2v2 split of four players over many rolls", () => {
		// Arrange
		const random = seeded(11);
		const seen = new Set();

		// Act
		for (let i = 0; i < 300; i++) {
			const { home } = drawRandomSides(players(4), { random });
			seen.add([...home].sort().join());
		}

		// Assert: C(4,2) = 6 possible home sides.
		expect(seen.size).toBe(6);
	});
});
