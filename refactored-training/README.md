# Refactored Training

A React, TypeScript, and Vite application with an ArcGIS map, Minesweeper, a leaderboard, and several interactive demos and games.

## Requirements

- Node.js 22.19 or newer (required by the local HTTPS certificate plugin)
- npm

## Start locally

```sh
npm ci
npm run dev
```

Open the HTTPS URL printed by Vite. The development server uses `vite-plugin-mkcert` to create a locally trusted certificate. On first start, allow the plugin to install its local certificate authority. If the browser still reports a certificate warning, check the Vite output and confirm the local CA is trusted by the current user.

## API configuration

The leaderboard and Minesweeper results use the `GameResults` API. By default, requests go to the same origin. To use a separate backend, create `.env.local` in the project root:

```dotenv
VITE_API_BASE_URL=https://localhost:7164
```

The backend must be running and its HTTPS certificate trusted by the browser. If it is unavailable, the leaderboard shows a retry action and game-result requests surface an error alert.

Serotonin Farm stores progress locally. If the save cannot be read or written, the game warns that the current session will not be saved; an unreadable existing save is left untouched.

## Routes

- `/` - Field Investigator map game with regional location packs, search, and location controls
- `/about` - About page
- `/game` - Minesweeper and custom board settings
- `/leaderboard` - Wins, statistics, and board categories
- `/clicking-game` - Serotonin Farm
- `/spy-game` - Top Secret Spies
- `/table` - Reusable table demo
- `/styling-examples` - Component and motion examples

In Field Investigator, guesses must be within 100 metres of the active note and within the selected difficulty's on-screen hit radius.

## Checks

```sh
npm test
npm run test:e2e
npm run lint
npm run build
```

The unit suite uses Vitest. End-to-end checks use Playwright and start their own Vite server on port `5180`. Install Chromium once if needed:

```sh
npx playwright install chromium
```

The map browser checks require network access to ArcGIS services. The leaderboard browser checks intercept API requests and do not modify real records. The GitHub Pages workflow runs lint, unit tests, the build, and browser tests with Node 24 on pull requests and before deployment.

## Build and deployment

```sh
npm run build
npm run preview
```

The build is configured for deployment under `/refactored-training/`. If deploying at a different path, update `base` in `vite.config.ts` and ensure the host serves the app's fallback page for client-side routes.

The Pages workflow currently deploys pushes to `master`; the Azure API workflow currently targets `main`. Confirm the intended release branch before changing either trigger. For a separate API, set the GitHub Actions repository variable `VITE_API_BASE_URL` to its public HTTPS origin before building, and allow the deployed frontend origin in the API's CORS settings. An unset variable uses the frontend origin. Vite embeds this value in the public build; never put credentials in it. See `../RefactoredWebapi/DEPLOYMENT_TODO.md` for Azure prerequisites.

Before a release, verify a direct visit and refresh on a nested route, the map and its assets, and leaderboard loading from the configured API. Use isolated test data and obtain authorization before testing API writes. If a release fails, redeploy a previously verified artifact or commit using the host's normal release process.
