/**
 * Component tests for the scorer/assist correction sheet: options of the
 * scoring side only, the scorer leaves the assist list, saving needs a
 * scorer, and a failed save keeps the sheet open with an error.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tolgee/svelte", async () => {
	const { readable } = await import("svelte/store");
	return {
		getTranslate: () => ({
			t: readable((key, params) => (params ? `${key}(${Object.values(params).join("-")})` : key)),
		}),
	};
});

import GoalCreditSheet from "../../../../src/lib/components/games/GoalCreditSheet.svelte";

const PLAYERS = [
	{ player_id: "a1", username: "Cem" },
	{ player_id: "a2", username: "Dana" },
];

function renderSheet(goal = {}, onSave = vi.fn(async () => {})) {
	const onClose = vi.fn();
	render(GoalCreditSheet, {
		goal: { index: 2, home: 1, away: 1, scoredBy: null, assistBy: null, ...goal },
		players: PLAYERS,
		onSave,
		onClose,
	});
	return { onSave, onClose };
}

const scorerGroup = () => screen.getByRole("group", { name: "game_detail.goal_credit.scorer" });
const assistGroup = () => screen.getByRole("group", { name: "game_detail.goal_credit.assist" });
const within = (group, name) =>
	[...group.querySelectorAll("button")].find((b) => b.textContent.trim() === name);
const saveButton = () => screen.getByRole("button", { name: "game_detail.goal_credit.save" });

describe("GoalCreditSheet", () => {
	it("names the goal in the title", () => {
		renderSheet();
		expect(screen.getByRole("dialog", { name: "game_detail.goal_credit.title(1:1)" })).toBeInTheDocument();
	});

	it("needs a scorer before saving", async () => {
		renderSheet();
		expect(saveButton()).toBeDisabled();

		await fireEvent.click(within(scorerGroup(), "Cem"));

		expect(saveButton()).toBeEnabled();
		expect(within(scorerGroup(), "Cem")).toHaveAttribute("aria-pressed", "true");
	});

	it("leaves the scorer out of the assist list", async () => {
		renderSheet();
		await fireEvent.click(within(scorerGroup(), "Cem"));

		expect(within(assistGroup(), "Cem")).toBeUndefined();
		expect(within(assistGroup(), "Dana")).toBeDefined();
		expect(within(assistGroup(), "game_detail.goal_credit.no_assist")).toHaveAttribute("aria-pressed", "true");
	});

	it("clears the assist when that player becomes the scorer", async () => {
		const { onSave } = renderSheet({ scoredBy: "a1", assistBy: "a2" });
		await fireEvent.click(within(scorerGroup(), "Dana"));
		await fireEvent.click(saveButton());

		expect(onSave).toHaveBeenCalledWith("a2", null);
	});

	it("saves scorer and assist", async () => {
		const { onSave } = renderSheet();
		await fireEvent.click(within(scorerGroup(), "Dana"));
		await fireEvent.click(within(assistGroup(), "Cem"));
		await fireEvent.click(saveButton());

		expect(onSave).toHaveBeenCalledWith("a2", "a1");
	});

	it("shows an error and stays usable when saving fails", async () => {
		renderSheet({}, vi.fn(async () => Promise.reject(new Error("422"))));
		await fireEvent.click(within(scorerGroup(), "Cem"));
		await fireEvent.click(saveButton());

		await waitFor(() =>
			expect(screen.getByRole("alert")).toHaveTextContent("game_detail.goal_credit.error"),
		);
		expect(saveButton()).toBeEnabled();
	});

	it("keeps Save disabled until something changes", async () => {
		renderSheet({ scoredBy: "a1", assistBy: "a2" });
		expect(saveButton()).toBeDisabled();

		await fireEvent.click(within(assistGroup(), "game_detail.goal_credit.no_assist"));
		expect(saveButton()).toBeEnabled();
	});

	it("cancel closes without saving", async () => {
		const { onSave, onClose } = renderSheet();
		await fireEvent.click(screen.getByRole("button", { name: "game_detail.goal_credit.cancel" }));

		expect(onClose).toHaveBeenCalled();
		expect(onSave).not.toHaveBeenCalled();
	});
});
