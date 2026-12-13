# CLAUDE.md - Project Instructions for Claude Code

## Project Overview

This is the **Striker** of the RasenBürosport Leipzig stack — the frontend application for the office-foosball tracker. It is a Svelte 5 / SvelteKit single-page app for recording matches, browsing stats, AI-powered match reports/predictions, and a 15-badge progression system.

**Repository roles in the ecosystem:**

- **Striker** (Application) — Goal scoring & frontend delivery (this repo: `rasenbuerosport-leipzig-app`)
- **Playmaker** (API) — Build-up play & data distribution (`rasenbuerosport-leipzig-api`)

There is no separate Coach repo — infrastructure is provisioned manually (Firebase Hosting for this app, Cloud Run + Cloud SQL for the API).

This project follows the same architectural patterns as the RB Leipzig engineering-unit Striker projects, but is **independent**: it does **not** consume the `@rasenballsport-leipzig/*` shared packages (referee, jersey, tactics) and does **not** use Microsoft Entra ID auth. Styling uses a project-local Tailwind 4 theme, and authentication is Firebase (Google Sign-In).

## Language & Communication

- **All code artifacts must be in English**: JSDoc, comments, documentation, variable names, commit messages
- User communication can be in German, but code output is always English
- App-facing copy ships in both German and English via Tolgee — keys go in `src/lib/i18n/{de,en}.json`

## Development Philosophies

- **KISS (Keep It Simple, Stupid)** — Prefer the simplest solution that works.
- **DRY (Don't Repeat Yourself)** — Extract repeated logic into `src/lib/utils/`, `src/lib/services/`, or `src/lib/components/`. There are no cross-project shared packages for this stack.
- **YAGNI (You Ain't Gonna Need It)** — Only implement what is currently needed.
- **Layered Architecture** — Routes (pages) → Components (presentation) → Services (API + Firebase) → Stores (state). Dependencies flow top-down.

## Technology Stack

- **Framework**: Svelte 5 with SvelteKit (file-based routing)
- **Language**: Plain JavaScript only — NO TypeScript
- **Framework config**: SvelteKit 3 reads its options from `sveltekit({ … })` in `vite.config.js`; there is no `svelte.config.js`
- **Build / Dev**: Vite 8 (Rolldown)
- **Styling**: TailwindCSS 4 (via `@tailwindcss/vite`) + project-local CSS variables in `src/app.css`
- **Charts**: Chart.js 4 (used directly — no shared chart-component package)
- **API client**: `apiRequest` helper in `src/lib/services/api.services.js` (uses native `fetch`, never call `fetch` directly)
- **Authentication**: Firebase Authentication (Google Sign-In via `firebase/auth`)
- **i18n**: Tolgee (`@tolgee/svelte`)
- **Adapter**: `@sveltejs/adapter-static` (SPA, fallback `index.html`) — deployed to Firebase Hosting
- **Linting/Formatting**: Biome 2.x (no shared config — local `biome.json`)

## Development Server

DO NOT start dev servers automatically. The dev server is either already running or will be started manually.

```bash
npm run dev      # Vite dev server (default port 5173)
npm run preview  # Preview the production build
```

Frontend talks to the API at `PUBLIC_API_URL` (default `http://localhost:3001` for local dev). See `DEVELOPMENT.md` for the full local stack setup.

### Environment variables

Every variable is declared in `src/env.js` with `defineEnvVars` (SvelteKit 3) and read from `$app/env/public`, e.g. `import { PUBLIC_API_URL } from "$app/env/public"`. Do not use the deprecated `$env/static/public` or `$env/dynamic/public`. All of them are `public` and `static`: the values are inlined at build time, since this static SPA has no server. A variable without a `schema` is required, and the build (and Vitest) stops with `env_invalid` if it is unset; `schema: optional` lets it be left out. Add new variables to `src/env.js`, `.env.example`, the `DEVELOPMENT.md` table and the `Match Day` build env together. `.env.test` holds dummy values for the required ones, because Vite validates them before any test runs; never put real values there. Vitest uses its own Kit `outDir` (`.svelte-kit-vitest`, set in `vite.config.js`): Kit writes the env modules to `<outDir>/generated/dev/env`, and with a shared `.svelte-kit` a test run replaced a running dev server's real values with these dummies (sign-in then failed with `auth/api-key-not-valid`).

## Svelte 5 Patterns (MANDATORY)

Use Svelte 5 runes exclusively. Never use legacy Svelte 4 syntax.

```svelte
<script>
  // Props
  let { title, items = [], onSelect } = $props();
  let { value = $bindable() } = $props();  // Two-way binding

  // State
  let count = $state(0);

  // Derived
  const total = $derived(items.reduce((sum, i) => sum + i.value, 0));
  const filtered = $derived.by(() => items.filter((i) => i.active));

  // Effects
  $effect(() => {
    console.log("count changed:", count);
  });
</script>

{#each items as item (item.id)}
  <div>{item.name}</div>
{/each}
```

**Do NOT use:**

- `$:` reactive declarations → use `$derived()`
- `onMount()` for subscriptions → use `$effect()`
- `export let` for props → use `$props()`
- `{#key}` blocks to force re-rendering for locale changes
- Each loops without a key

### Reactive Language/Locale Pattern

```svelte
<script>
  import { tolgee } from "#lib/config/i18n.config.js";

  let currentLanguage = $state(tolgee.getLanguage());

  $effect(() => {
    const update = () => { currentLanguage = tolgee.getLanguage(); };
    tolgee.on("language", update);
  });

  const currentLocale = $derived(currentLanguage === "de" ? "de-DE" : "en-US");
</script>
```

## API Communication

Always use `apiRequest` from `#lib/services/api.services.js` — it handles `Authorization: Bearer <id-token>` automatically by reading the current Firebase user.

```javascript
import { apiRequest } from "#lib/services/api.services.js";

const { data } = await apiRequest("/v1/games?limit=20");
const result = await apiRequest("/v1/games", {
  method: "POST",
  body: JSON.stringify(payload),
});
```

The backend returns the standard envelope `{ code, title, message, data, error }`. Read `.data` for the payload.

Do **not** call `fetch(...)` directly from components or stores.

## Authentication

Auth is Firebase Authentication via Google Sign-In:

- `signInWithPopup` for login (`#lib/services/auth.services.js`)
- The current user is exposed via `firebase/auth`'s `auth.currentUser` and via the `auth.stores.js` store
- Protected routes live under `/app/*` — the layout (`/app/+layout.svelte`) redirects unauthenticated users to `/auth/login`
- Each API call attaches a fresh ID token (Firebase SDK handles refresh)
- The API only admits verified `@redbulls.com` accounts and answers everyone else with 403 `User not authorized` (the app matches on that exact message). The app then **signs the user out**: `LoginForm.svelte` shows `auth.errors.not_authorized`, and `/app/+layout.svelte` redirects to `/auth/login`. It must never delete the Firebase account. After a wrong rejection, the next sign-in would get a new uid and lose the link to the user's profile and match history.
- `ProfileEditor.svelte` sends `avatar_url` only after a new upload. The API checks it against an allow-list (own uploads in the project's Storage bucket, Google profile photos), so re-sending an old value could block a plain username change.

Public routes: `/`, `/auth/*`. Authenticated routes: everything under `/app/*`.

## Styling

The app has two fixed designs instead of a light/dark theme: **A "RB Leipzig"** (default; red, white and navy) and **B "Fußballplatz"** (white cards on a mown pitch), picked per device in Settings. Neither follows the OS light/dark setting. **`docs/DESIGN.md` is the guide** — read it before touching UI: tokens, building-block classes, shared components, rules and a mockup-colour table.

- `src/app.css` is the only file with colour values. `@theme` defines the colour roles with their A values (`--color-surface`, `--color-ink`, `--color-muted`, `--color-line`, `--color-brand`, `--color-win`, `--color-loss`, …) and switches the default Tailwind palette off (`--color-*: initial`), so `bg-blue-500` renders nothing. `:root[data-variant="b"]` overrides what differs in B; shape and type roles (`--radius-*`, `--shadow-*`, `--font-title`, …) sit in `:root`.
- Use the utilities the roles generate (`bg-surface`, `text-muted`, `border-line`, `bg-brand`) or `var(--color-…)` in `<style>` blocks. No hex/rgb literals, no default-palette classes, no `dark:` variants.
- Build from the shared pieces: classes in `app.css` (`.card`, `.chip-*`, `.result-*`, `.score`, `.btn-*`, `.field`, `.progress`, …) and `src/lib/components/ui/` (`Section`, `PlayerAvatar`, `SegmentedControl`, `Sheet`, …).
- Variant-specific CSS goes in the component as `:global([data-variant="b"]) .thing { … }`; branch markup on `$designVariant` only where the structure differs.
- Component `<style>` rules are unlayered and beat Tailwind utilities: never set the same property through both (e.g. `display` plus `lg:hidden`).
- The page colour sits on `<html>` only, so B's pitch (`layout/PitchBackground.svelte`) shows through; never paint `bg-page` on a page wrapper. Text straight on the page background gets `.on-page`.
- Fonts are self-hosted OFL stand-ins via `@fontsource` (Anton, Barlow, Barlow Condensed). The RB Leipzig house fonts, logo and pictograms are licensed for RB Leipzig assets only and must not ship; the app's crest is `static/logo.png`. The project does not use the Jersey design system.
- Page layout: CSS Grid; content layout: Flexbox.

### Charts

Use Chart.js 4 directly. There is no shared chart-component package — wrap chart instances in small Svelte components under `src/lib/components/{domain}/`. Take colours and fonts from `getChartTheme()` / `getBaseChartOptions()` in `src/lib/utils/chart.utils.js`, which read the active design's roles.

## Accessibility (WCAG 2.1 Level A & AA)

- All images need alt text (empty `alt=""` for decorative)
- Never rely on color alone for meaning — pair color cues with icons/text
- Contrast: 4.5:1 normal text, 3:1 large text (18pt+) — verify in both designs (A and B)
- All interactive elements must be keyboard accessible
- Use semantic HTML (`<main>`, `<section>`, `<nav>`, `<article>`, `<button>` for buttons)
- Proper ARIA on custom interactive elements
- Focus indicators must remain visible — do not remove the default ring
- Form controls must have labels

## State Management

- Use Svelte 5 stores under `src/lib/stores/`
- `auth.stores.js` — current user + auth state (subscribes to Firebase `onAuthStateChanged`)
- `designVariant.stores.js` — design A or B for this device (`localStorage` key `rbl:design-variant`), applied as `<html data-variant>`; an inline script in `app.html` sets it before the first paint
- `season.stores.js` — currently selected season for season-scoped queries
- Prefer local `$state` in components for UI-only state; lift to a store only when shared across routes

## File Naming Conventions

- **Components**: `PascalCase.svelte` (e.g. `GameCard.svelte`, `MatchReportPanel.svelte`)
- **All other JS files**: `camelCase.{category}.js`
  - Services: `name.services.js`
  - Stores: `name.stores.js`
  - Utils: `name.utils.js`
  - Config: `name.config.js`
  - Constants: `name.constants.js`
- **Routes**: SvelteKit conventions (`+page.svelte`, `+layout.svelte`, `+layout.js`); folders may include dynamic segments like `[id]`

## Project Structure

```
storage.rules                 # Firebase Storage security rules (deployed by hand, see CI/CD)
docs/DESIGN.md                # Design system: tokens, classes, components, rules
src/
  app.css                     # Tailwind import, design tokens (A + B), building-block classes
  env.js                      # Declares every PUBLIC_* env var (required or optional)
  app.html                    # SvelteKit shell
  service-worker.js           # Web push only (push + notificationclick), no caching
  routes/                     # SvelteKit file-based routing
    +page.svelte              # Redirects to /app/dashboard or /auth/login
    auth/
      login/                  # Google sign-in
      callback/               # Auth callback
      setup/                  # First-time profile setup
    app/                      # Authenticated area (layout enforces auth)
      challenges/             # Weekly challenges, active + history tabs
      compare/                # Player vs player; /h2h/[a]/[b] head-to-head
      dashboard/              # User dashboard
      duo/                    # /[id] duo profile, id = <playerA>_<playerB>
      games/                  # /new game wizard, /[id] match detail
      history/                # Match list with filters; ROUTES.GAMES points here
      leaderboard/            # Season ELO ranking (players, duos), FC27/FC26 switch
      profile/                # Own + /[id] profiles, each with /trophies
      recap/                  # /[season] season recap story (FC26 Rückblick)
      seasons/                # Season list + archive
      settings/               # Edit profile, design A/B, push, feedback, logout
      stats/                  # Personal + community stats, per season
      teams/                  # Team catalog
      wrapped/                # Weekly wrapped recap
  lib/
    components/               # PascalCase.svelte, grouped by domain
      auth/  challenges/  charts/  compare/  duo/  games/
      historie/  home/  icons/  layout/  leaderboard/  liveMatch/
      penaltyShootout/  playerProfile/  profile/  recap/  season/
      stats/  trophies/  ui/  wrapped/
    services/                 # {name}.services.js; api = HTTP client wrapper
      api  auth  challenges  odds  playerProfile  push
      recording  talkshow  teams  trophies  wrapped
    stores/                   # auth, designVariant, season
    config/                   # firebase.config.js, i18n.config.js
    constants/                # liveMatch, reporters, routes, teams, trophies, upload
    utils/                    # framework-agnostic helpers
    i18n/                     # de.json, en.json (Tolgee keys)
    data/  assets/            # static data + assets imported into components
tests/
  setup.js                    # Vitest setup: jest-dom matchers + jsdom API stubs
  unit/                       # Vitest unit + component tests (jsdom)
    service-worker.test.js    # src/service-worker.js push artwork paths
    components/               # Component tests, mirroring src/lib/components/
    constants/                # Tests for helpers in src/lib/constants/
    routes/                   # Route tests, mirroring src/routes/
    utils/                    # Tests for src/lib/utils/
  rules/                      # storage.rules against the Storage emulator (own Vitest config)
  e2e/                        # Playwright end-to-end specs (*.spec.js)
```

## Testing

Vitest runs the unit and component tests, Playwright the end-to-end tests. Vitest is configured in the `test` block of `vite.config.js` (there is no root `vitest.config.js`; the Storage rules tests below have their own), Playwright in `playwright.config.js`. The commands are in the Available Scripts table below.

- **Environment**: `jsdom` for every unit and component test file, with `globals: false` — import `describe`, `it`, `expect` and `vi` from `vitest`
- **Setup**: `tests/setup.js` runs before each unit and component test file. It registers the `@testing-library/jest-dom` matchers and stubs APIs jsdom lacks (`navigator.vibrate`, `matchMedia`, `ResizeObserver`). Mock anything domain-specific per test with `vi.mock(...)`, not there
- **Discovery**: `tests/unit/**/*.test.js` and `src/**/*.test.js`; `tests/e2e/**` is excluded from Vitest, and `tests/rules/**` runs only through `npm run test:rules`
- **Components**: `@testing-library/svelte`. Keep the `svelteTesting()` plugin in `vite.config.js` — it makes tests resolve Svelte's client build; without it, rendering throws `lifecycle_function_unavailable`
- **E2E**: Playwright specs in `tests/e2e/`, Chromium only. `npm run test:e2e` starts `npm run dev` on port 5173 for the run, or reuses a dev server already running there; set `E2E_BASE_URL` to test a running deployment instead. Install the browser once with `npx playwright install chromium`
- **Pattern**: AAA (Arrange-Act-Assert)
- **Mocking**: mock `apiRequest`, Firebase auth and Tolgee — never hit the real API or Firebase in tests. A Tolgee mock must return `t` as a readable store (see `tests/unit/components/trophies/TrophyCard.test.js`). A component that reads the language through the `tolgee` singleton also needs `vi.mock("#lib/config/i18n.config.js", () => ({ tolgee: { getLanguage: () => "en", on: vi.fn() } }))`, because the real config cannot load against a `@tolgee/svelte` mock that only provides `getTranslate` (see `tests/unit/routes/app/history.page.test.js`)
- **Test files**: `{Name}.test.js` for components, `{name}.utils.test.js` for utils, `{name}.services.test.js` for services

### Tests in CI

`Pre-Match Checks` (`.github/workflows/pre-match-checks.yml`) runs `npm run test:unit` as **Training Session (Unit Tests)** on every pull request and every push to `main`. Its **Medical Check (Coverage Thresholds)** step (`npm run test:coverage`) stays commented out until coverage reaches the 60% thresholds (lines, functions, statements, branches) in `vite.config.js`. Until then, `npm run test:coverage` exits non-zero on the threshold check even when every test passes. E2E tests do not run in CI, and the tag-triggered `Match Day` deploy runs lint + format only.

### Storage rules tests

`tests/rules/storage.rules.test.js` checks `storage.rules` in the Firebase Storage emulator with `@firebase/rules-unit-testing`. `npm run test:rules` wraps `tests/rules/vitest.config.js` (Node environment) in `npx firebase-tools emulators:exec` for the `demo-rasenbuerosport` project, so it never touches real Firebase resources. The emulator needs Java 21+ and downloads its rules runtime on the first run. On Java 24+ the runtime prints a `sun.misc.Unsafe` deprecation warning that firebase-tools labels "Unexpected rules runtime error"; it is harmless. CI does not run these tests, so run them whenever `storage.rules`, `upload.constants.js` or an upload in `ProfileEditor.svelte`, `MatchReporterAwaitingCard.svelte` or `image.utils.js` changes. The size boundary cases import `AVATAR_MAX_BYTES` and `MATCH_STATS_MAX_BYTES`, so a client limit that drifts from the rules fails the suite. `@firebase/rules-unit-testing` 6.x peers on `firebase` 13; bump both in the same PR on the next `firebase` major, or `npm install` fails with `ERESOLVE`.

Every `npx firebase-tools` call (`test:rules`, `deploy`, the commands in these docs) passes `--engine-strict=false`. `.npmrc` sets `engine-strict=true`, and firebase-tools 15 still depends on `superstatic` 10, which declares Node 20, 22 or 24 only, so on Node 26 npx stops with `EBADENGINE` before running anything. The flag only applies to that npx install and turns the error into a warning; `npm ci` stays strict. The `Match Day` deploy step cannot pass a flag to the `npx firebase-tools@latest` call inside `action-hosting-deploy`, so it sets `npm_config_engine_strict: "false"` in that step's env instead (the v2.4.0 deploy failed without it). Drop it once firebase-tools moves to `superstatic` 12 (Node 26 support).

### File paths in tests

Under jsdom, `new URL("../../static", import.meta.url)` resolves to `http://localhost:3000/static`, not to a path next to the test file. Vite rewrites that pattern (a literal path plus `import.meta.url`) at transform time to `new URL("/static", self.location)`, and jsdom's `self.location` is `http://localhost:3000/`. The global `URL` is jsdom's, but that is not the cause — importing `URL` from `node:url` gives the same result. Build file-system paths with `import.meta.dirname` and `node:path` instead, as `tests/unit/service-worker.test.js` does:

```javascript
import { join } from "node:path";

const STATIC_DIR = join(import.meta.dirname, "../../static");
```

## Internationalization

- Tolgee config in `src/lib/config/i18n.config.js`
- Translation files: `src/lib/i18n/de.json`, `src/lib/i18n/en.json`
- `getTranslate()` returns a Svelte STORE — the destructured `t` is a `Readable`, NOT a callable function. ALWAYS use the auto-subscribe `$t(...)` prefix:
  - Template: `{$t('key')}`
  - Script (must be reactive): `const label = $derived($t('key'))`
  - With placeholders: `$t('key', { count: n })` against an i18n value like `"You have {count} items"`
- DO NOT write `t('key')` — it throws `TypeError: t is not a function` at the first render. This regression has shipped twice in the trophy room; both times by reaching for the destructured `t` directly inside `$derived(...)` blocks. Patterns to compare against when unsure: `ProfileSpiderSection.svelte` (`$derived(...map(k => $t(...)))`) and `ProfilePage.svelte` (template `{$t(...)}`).
- Keep keys flat or shallowly nested by domain (`game.create.title`, `stats.label.winRate`)
- Add both `de` and `en` for every new key
- Dates, month and weekday names and decimals follow the UI language too. The page or container reads it with the reactive pattern (see Svelte 5 Patterns) and passes `locale` down as a prop; children never fall back to German silently. Format with `Intl` (`dateLabels.utils.js`, `formatAwardValue`) rather than German word lists or `.replace(".", ",")`. Helpers that only tell German from English (`relativeTime`, `groupMatchesByDate`, `generatePlayerTags`) take the language (`"de"`/`"en"`); `Intl` calls take `currentLocale`.
- The language is fixed to `de` for now: Tolgee starts in `de` and nothing calls `tolgee.changeLanguage`, so English cannot be checked in the browser yet. Cover the English path in tests by mocking the singleton's `getLanguage()`.

## Code Style

- Plain JavaScript with ES6+ syntax, async/await, destructuring
- Optional chaining (`?.`) and nullish coalescing (`??`) wherever they help
- ES Modules — `"type": "module"` in package.json
- Tabs for indentation (Biome config)
- Import from `src/lib/` through the `#lib/...` subpath import (declared under `imports` in `package.json`) with the full file extension, e.g. `#lib/services/api.services.js`. SvelteKit 3 removed `$lib`
- JSDoc on ALL exported functions with `@param`, `@returns`, and at least one `@example` for non-trivial logic
- Run `npm run check` before committing — Biome handles lint + format

## CI/CD

### Git Workflow

Never push directly to `main`. Always use feature branches and pull requests.

- **Branch naming**: `<type>/<short-description>` (e.g. `feat/add-wrapped-screen`, `fix/card-contrast`)
- **PR checks**: lint + format must pass
- **Merge strategy**: Squash merge, delete branch after merge

### Deployment — Firebase Hosting, release-driven

Unlike the RB Leipzig engineering-unit Striker projects, this app deploys to **Firebase Hosting**, not Cloud Storage + Cloud CDN.

The GitHub Actions `Match Day` workflow runs **only on `v*` tag pushes**. Pushes to `main` run `Pre-Match Checks` (lint + format) but do **not** deploy.

Cut a release with:

```bash
npm run release           # auto-bump from conventional commits
npm run release -- 1.2.0  # explicit version
```

`changelogen` bumps the version, writes `CHANGELOG.md`, tags `v<version>`, pushes — and the tag push triggers Match Day, which builds and deploys to Firebase Hosting.

Local fallback (for emergencies / testing the deploy outside the workflow):

```bash
npm run build      # adapter-static → ./build
npm run deploy     # build + firebase deploy --only hosting
```

`firebase.json` configures the SPA rewrites (`** → /index.html`) and long-cache headers for hashed assets. The matching API runs on Cloud Run; keep `PUBLIC_API_URL` and the API's `CORS_ORIGIN` in sync between environments.

### Storage rules — deployed by hand

`storage.rules` holds the Firebase Storage security rules; `firebase.json` points `firebase deploy --only storage` and the Storage emulator at it. Match Day deploys Hosting only (`action-hosting-deploy` runs `deploy --only hosting`), so a rules change goes live only when someone deploys it:

```bash
npm run test:rules
npx --engine-strict=false firebase-tools deploy --only storage --project rasenbuerosport-leipzig-9d54f
```

Always pass `--project`: `.firebaserc` only holds a placeholder. The Firebase CLI must be signed in with an account that has access to the project.

The rules only bind the client SDK (`firebasestorage.googleapis.com`). The API (Admin SDK) and the capture pipeline (`gsutil`) bypass them. Reads through `storage.googleapis.com` URLs (highlights, audio, team logos) are governed by bucket IAM and object ACLs instead; see `infrastructure/NOTES.md` in the API repo.

- `avatars/<uid>/<file>`: create or replace only by the owner, with a verified `@redbulls.com` account; images except SVG, at most 2 MiB (`AVATAR_MAX_BYTES`). Everyone may read.
- `match-stats/<gameId>/<file>`: create or replace by any verified `@redbulls.com` account; images except SVG, at most 10 MiB (`MATCH_STATS_MAX_BYTES`). Only those accounts may read through the SDK.
- `team-logos/**`: everyone may read. The `teams` table links logos through `storage.googleapis.com`, which bucket IAM serves; this rule keeps the token-less Firebase URL form working as well. No client writes.
- Everything else is denied, and so is every list or delete.

Download URLs from `getDownloadURL()` carry a token and bypass the rules, so stored avatar and screenshot URLs keep working for signed-out viewers.

The client side of this contract lives in `src/lib/constants/upload.constants.js` (the size limits) and `isUploadableImageType` in `src/lib/utils/image.utils.js` (the type check). Both components validate against them before uploading and show `error_file_type` / `error_file_size` instead of a raw `storage/unauthorized` error. `resizeImage` re-encodes match-stats screenshots that are wider than 1920 px or over the size limit. If you change an upload path, a limit or the accepted types, update `storage.rules` and its tests in the same PR. The account check mirrors `isAllowedAccount` in the API's `auth.middlewares.js` (added in juniordev4life/rasenbuerosport-leipzig-api#85), so change both together.

Deploy the rules from an up-to-date `main` after the PR is merged, so the live rules always match the repo.

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server (port 5173) |
| `npm run build` | Production build (adapter-static → `./build`) |
| `npm run preview` | Preview the production build locally |
| `npm run check` | Biome lint + format with auto-fix |
| `npm run lint:check` | Biome lint, no fixes |
| `npm run format:check` | Biome format check, no fixes |
| `npm run test:unit` | Vitest unit + component tests, single run (what CI runs) |
| `npm run test:unit:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest single run with v8 coverage (text, html, lcov → `coverage/`) and the 60% thresholds |
| `npm run test:rules` | `storage.rules` tests in the Storage emulator (needs Java 21+, not run in CI) |
| `npm run test:e2e` | Playwright e2e tests (starts the dev server unless one is running or `E2E_BASE_URL` is set) |
| `npm run test:e2e:ui` | Playwright UI mode |
| `npm run test:e2e:debug` | Playwright headed with the Inspector, for step-through debugging |
| `npm run deploy` | Build + Firebase Hosting deploy |

## Commit Messages

Follow Conventional Commits:

```
<type>[optional scope]: <description>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

Breaking changes: `feat(api)!: rename PUBLIC_API_URL to VITE_API_URL`

## Code Review Standards

After completing any implementation, review the code for:

- Functions longer than 30 lines (likely doing too much — split them)
- Logic duplicated more than twice (extract to a util/helper or component)
- Exported functions without JSDoc — every one needs name, description, `@param`, `@returns`, and at least one `@example` for non-trivial behavior
- Components with more than 3 props that could be grouped into a single object prop
- Missing error handling on `apiRequest` calls (catch + user-facing message)
- Direct `fetch(...)` usage instead of `apiRequest`
- Hardcoded color literals or default-palette classes instead of theme tokens (breaks design B)
- New UI not checked in both designs (A and B), at phone and desktop width
- Each loops without a key
- New strings shipped without `de` + `en` Tolgee keys
