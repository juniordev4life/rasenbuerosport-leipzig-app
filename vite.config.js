import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vitest/config";

/**
 * Vite + Vitest configuration for the Striker app.
 *
 * SvelteKit 3 reads its options from the `sveltekit()` plugin here (there is
 * no `svelte.config.js`): adapter-static builds a SPA with `index.html` as the
 * fallback for every route, and the version poll is off.
 *
 * Coverage thresholds: 60% for lines, functions, statements and branches,
 * applied globally to all covered `src/` files (no per-directory overrides).
 * `app.html`, `app.css`, route `+layout.js`/`+page.js` files and tests are
 * excluded from coverage.
 *
 * The `svelteTesting()` plugin flips Vite into browser-resolution mode for
 * test runs so `@testing-library/svelte`'s `mount(...)` resolves the
 * client-side build of Svelte 5 instead of the server build (which would
 * throw `lifecycle_function_unavailable`).
 *
 * Vitest gets its own Kit `outDir`. Kit writes the env modules to
 * `<outDir>/generated/dev/env` in dev and in test runs alike, and the dev
 * server serves them from there. Sharing `.svelte-kit` let a test run replace
 * the real `.env` values of a running dev server with the dummies from
 * `.env.test`, which broke sign-in with `auth/api-key-not-valid`.
 */
export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			adapter: adapter({ fallback: "index.html" }),
			// Kit 3 polls `_app/version.json` hourly by default; nothing reads
			// `updated`, so keep the Kit 2 behaviour (no polling).
			version: { pollInterval: 0 },
			outDir: process.env.VITEST ? ".svelte-kit-vitest" : ".svelte-kit",
		}),
		svelteTesting(),
	],
	test: {
		environment: "jsdom",
		globals: false,
		setupFiles: ["./tests/setup.js"],
		include: ["tests/unit/**/*.test.js", "src/**/*.test.js"],
		exclude: [
			"tests/e2e/**",
			"node_modules/**",
			"build/**",
			".svelte-kit/**",
			".svelte-kit-vitest/**",
		],
		coverage: {
			provider: "v8",
			reporter: ["text", "html", "lcov"],
			include: ["src/**/*.js", "src/**/*.svelte"],
			exclude: [
				"src/app.html",
				"src/app.css",
				"src/app.d.ts",
				"src/**/+layout.js",
				"src/**/+page.js",
				"**/*.test.js",
			],
			thresholds: {
				lines: 60,
				functions: 60,
				statements: 60,
				branches: 60,
			},
		},
	},
});
