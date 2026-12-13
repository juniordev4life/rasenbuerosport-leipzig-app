import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

/**
 * Vitest global setup — runs once before every test file.
 *
 * Stubs browser APIs that jsdom does not implement and that some components
 * touch (haptics, ResizeObserver, matchMedia, Web Animations). Keep this file tight: prefer
 * per-test mocking via `vi.mock(...)` for everything domain-specific
 * (`apiRequest`, Firebase, Tolgee).
 */

// Haptic feedback used by MinutePicker and friends.
if (!("vibrate" in navigator)) {
	Object.defineProperty(navigator, "vibrate", {
		value: vi.fn(),
		writable: true,
		configurable: true,
	});
}

// matchMedia is used by theme + responsive helpers.
if (!window.matchMedia) {
	Object.defineProperty(window, "matchMedia", {
		writable: true,
		value: vi.fn().mockImplementation((query) => ({
			matches: false,
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})),
	});
}

// Node 25+ ships its own `localStorage` global, which is undefined without
// `--localstorage-file` and shadows jsdom's. Swap in an in-memory Storage
// so code reading `window.localStorage` behaves as in the browser.
if (!window.localStorage) {
	const entries = new Map();
	const storage = {
		get length() {
			return entries.size;
		},
		key: (index) => [...entries.keys()][index] ?? null,
		getItem: (key) => (entries.has(key) ? entries.get(key) : null),
		setItem: (key, value) => entries.set(String(key), String(value)),
		removeItem: (key) => entries.delete(key),
		clear: () => entries.clear(),
	};
	for (const target of [window, globalThis]) {
		Object.defineProperty(target, "localStorage", {
			value: storage,
			configurable: true,
		});
	}
}

// ResizeObserver is used by chart components.
if (!window.ResizeObserver) {
	window.ResizeObserver = class {
		observe() {}
		unobserve() {}
		disconnect() {}
	};
}

// Svelte transitions run on the Web Animations API (every ui/Sheet uses
// fade + fly). Finish each animation at once.
if (typeof Element.prototype.animate !== "function") {
	Element.prototype.animate = () => {
		const animation = { onfinish: null, cancel: vi.fn(), currentTime: 0 };
		queueMicrotask(() => animation.onfinish?.());
		return animation;
	};
}
