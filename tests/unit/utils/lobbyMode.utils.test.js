import { afterEach, describe, expect, it } from "vitest";
import {
	LOBBY_MODES,
	loadLobbyMode,
	saveLobbyMode,
	switchLobbyMode,
} from "#lib/utils/lobbyMode.utils.js";

afterEach(() => {
	window.localStorage.clear();
});

describe("loadLobbyMode / saveLobbyMode", () => {
	it("defaults to manual on a fresh device", () => {
		// Act + Assert
		expect(loadLobbyMode()).toBe(LOBBY_MODES.MANUAL);
	});

	it("remembers random once it was used", () => {
		// Arrange
		saveLobbyMode(LOBBY_MODES.RANDOM);

		// Act + Assert
		expect(loadLobbyMode()).toBe(LOBBY_MODES.RANDOM);
	});

	it("falls back to manual for an unknown stored value", () => {
		// Arrange
		window.localStorage.setItem("rbl:lobby-mode", "chaos");

		// Act + Assert
		expect(loadLobbyMode()).toBe(LOBBY_MODES.MANUAL);
	});
});

describe("switchLobbyMode", () => {
	it("turns everyone on a side into participants when switching to random", () => {
		// Act
		const next = switchLobbyMode({
			to: LOBBY_MODES.RANDOM,
			homePlayers: ["jay", "__guest__home"],
			awayPlayers: ["lena"],
			participants: ["old"],
		});

		// Assert
		expect(next).toEqual({
			homePlayers: [],
			awayPlayers: [],
			participants: ["jay", "__guest__1", "lena"],
		});
	});

	it("keeps the earlier participants when no side has anyone", () => {
		// Act
		const next = switchLobbyMode({
			to: LOBBY_MODES.RANDOM,
			homePlayers: [],
			awayPlayers: [],
			participants: ["jay", "lena"],
		});

		// Assert
		expect(next.participants).toEqual(["jay", "lena"]);
	});

	it("hands a draw on screen to manual mode for tweaking", () => {
		// Act
		const next = switchLobbyMode({
			to: LOBBY_MODES.MANUAL,
			homePlayers: ["jay", "__guest__home"],
			awayPlayers: ["lena", "__guest__away"],
			participants: ["jay", "lena", "__guest__1", "__guest__2"],
		});

		// Assert
		expect(next.homePlayers).toEqual(["jay", "__guest__home"]);
		expect(next.awayPlayers).toEqual(["lena", "__guest__away"]);
		expect(next.participants).toHaveLength(4);
	});
});
