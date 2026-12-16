import { beforeEach, describe, expect, it } from "vitest";
import {
	colorsForLineup,
	loadControllerColors,
	missingControllerColors,
	needsControllerColors,
	pickControllerColor,
	prefillControllerColors,
	saveControllerColors,
} from "#lib/utils/controllerColors.utils.js";

describe("needsControllerColors", () => {
	it("asks from three real players on (2v1, 2v2)", () => {
		expect(needsControllerColors(["a", "b"], ["c"])).toBe(true);
		expect(needsControllerColors(["a", "b"], ["c", "d"])).toBe(true);
	});

	it("does not ask in 1v1 or when guests fill the extra slots", () => {
		expect(needsControllerColors(["a"], ["b"])).toBe(false);
		expect(needsControllerColors(["a", "__guest__1"], ["b"])).toBe(false);
	});
});

describe("missingControllerColors", () => {
	it("needs one pick per real player", () => {
		expect(missingControllerColors({}, ["a", "b"], ["c", "d"])).toBe(4);
		expect(missingControllerColors({ a: "pink" }, ["a", "b"], ["c"])).toBe(2);
	});

	it("is 0 in 1v1 and once everybody has a colour", () => {
		expect(missingControllerColors({}, ["a"], ["b"])).toBe(0);
		expect(
			missingControllerColors({ a: "yellow", b: "cyan", c: "pink" }, ["a", "b"], ["c"]),
		).toBe(0);
	});

	it("ignores guests and picks of players outside the lineup", () => {
		expect(
			missingControllerColors({ z: "pink" }, ["a", "__guest__1"], ["b", "c"]),
		).toBe(3);
	});

	it("is satisfied by four picks when more than four people play", () => {
		const colors = { a: "yellow", b: "cyan", c: "pink", d: "purple" };
		expect(missingControllerColors(colors, ["a", "b", "e"], ["c", "d", "f"])).toBe(0);
		expect(missingControllerColors({}, ["a", "b", "e"], ["c", "d"])).toBe(4);
	});
});

describe("pickControllerColor", () => {
	it("sets a free colour", () => {
		expect(pickControllerColor({}, "a", "pink")).toEqual({ a: "pink" });
	});

	it("moves a taken colour to the new player", () => {
		expect(pickControllerColor({ a: "pink", b: "cyan" }, "b", "pink")).toEqual({
			b: "pink",
		});
	});

	it("clears the colour when tapped again", () => {
		expect(pickControllerColor({ a: "pink" }, "a", "pink")).toEqual({});
	});

	it("does not mutate the input", () => {
		const colors = { a: "pink" };
		pickControllerColor(colors, "b", "cyan");
		expect(colors).toEqual({ a: "pink" });
	});
});

describe("colorsForLineup", () => {
	it("drops players who are not in the lineup", () => {
		expect(colorsForLineup({ a: "pink", z: "cyan" }, ["a", "b"])).toEqual({
			a: "pink",
		});
	});

	it("drops unknown colours and duplicates", () => {
		expect(
			colorsForLineup({ a: "green", b: "pink", c: "pink" }, ["a", "b", "c"]),
		).toEqual({ b: "pink" });
	});
});

describe("prefillControllerColors", () => {
	it("keeps current picks over remembered ones", () => {
		expect(
			prefillControllerColors({ a: "pink" }, { b: "pink", c: "cyan" }, ["a", "b", "c"]),
		).toEqual({ a: "pink", c: "cyan" });
	});

	it("fills remembered colours for a rematch with no picks yet", () => {
		expect(
			prefillControllerColors({}, { a: "yellow", b: "pink", z: "cyan" }, ["a", "b"]),
		).toEqual({ a: "yellow", b: "pink" });
	});
});

describe("load/saveControllerColors", () => {
	beforeEach(() => window.localStorage.clear());

	it("returns {} when nothing or garbage is stored", () => {
		expect(loadControllerColors()).toEqual({});
		window.localStorage.setItem("rbl:controller-colors", "not json");
		expect(loadControllerColors()).toEqual({});
	});

	it("remembers picks and lets a new owner take a colour over", () => {
		saveControllerColors({ a: "pink", b: "cyan" });
		saveControllerColors({ c: "pink" });

		expect(loadControllerColors()).toEqual({ b: "cyan", c: "pink" });
	});
});
