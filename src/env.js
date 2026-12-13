import { defineEnvVars } from "@sveltejs/kit/env";

/**
 * Optional variable: an unset value stays `undefined` instead of failing the
 * build.
 *
 * @param {string | undefined} value - Raw value from the environment
 * @returns {string | undefined} The value unchanged
 */
const optional = (value) => value;

/**
 * Environment variables the app reads through `$app/env/public`.
 *
 * Every variable is public and static: this is a static SPA without a server,
 * so values are inlined at build time (Match Day passes them in from GitHub
 * secrets). A variable without a `schema` must be set, though it may be an
 * empty string; `optional` ones may be left out entirely.
 */
export const variables = defineEnvVars({
	PUBLIC_FIREBASE_API_KEY: { public: true, static: true },
	PUBLIC_FIREBASE_AUTH_DOMAIN: { public: true, static: true },
	PUBLIC_FIREBASE_PROJECT_ID: { public: true, static: true },
	PUBLIC_FIREBASE_STORAGE_BUCKET: { public: true, static: true },
	PUBLIC_FIREBASE_APP_ID: { public: true, static: true },
	PUBLIC_API_URL: {
		public: true,
		static: true,
		description: "Base URL of the RasenBürosport API",
	},
	PUBLIC_VAPID_KEY: {
		public: true,
		static: true,
		description: "Public VAPID key for web push subscriptions",
	},
	PUBLIC_TOLGEE_API_URL: {
		public: true,
		static: true,
		schema: optional,
		description: "Tolgee API URL; defaults to https://app.tolgee.io",
	},
	PUBLIC_TOLGEE_API_KEY: { public: true, static: true, schema: optional },
	PUBLIC_AUDIO_REPORT_ENABLED: {
		public: true,
		static: true,
		schema: optional,
		description: 'Set to "true" to generate audio match reports',
	},
});
