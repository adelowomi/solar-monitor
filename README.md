# Sunhouse

A personal dashboard for a Lutian WF-series hybrid solar inverter, built for Lagos power conditions. It shows whether the grid is on, how long the battery will last, and raises an alarm when power is lost.

## Architecture

The app is a React 19 + Vite + TypeScript single-page app. It talks to the Sunhouse API (.NET, in the separate `sunhouse-api` repo) through a generated hey-api client. The client is generated from the committed OpenAPI snapshot `openapi/sunhouse-v1.json` into `src/lib/api/` and is never hand-edited. Data fetching uses TanStack Query. Styling is CSS modules with tokens in `src/shared/styles/tokens.css`.

Code is grouped by feature (`src/features/<feature>/`), shared code lives in `src/shared/`, and `src/app/` composes the features into routes. Features never import each other.

## What it does

- **Now** (`/`): two views of the same live data. The Signal view is a big status screen for a glance. The Control room view is a denser instrument panel. Both show the load chart.
- **History** (`/history`): outages, solar and consumption over a date range, with CSV download.
- **Settings** (`/settings`): device settings, battery and alert configuration, email and webhook recipients, and push devices.
- **Alarm**: sounds when the grid drops. It auto-arms on load, keeps the screen awake with a wake lock, and re-arms on the first click if the browser blocks sound.
- **Web push**: alerts reach the phone through the service worker in `public/sw.js`, which shares its de-duplication store with the app.

## Configuration

Set these in `.env.local` (see `.env.local.example`):

| Variable | Description |
|---|---|
| `VITE_SUNHOUSE_API_BASE` | Base URL of the Sunhouse API |
| `VITE_SUNHOUSE_API_KEY` | API key the client sends with every secured call |

Vite builds every `VITE_` variable into the public JavaScript bundle, so `VITE_SUNHOUSE_API_KEY` is visible to anyone who loads the site. Treat it as public: anyone with the URL can read it and call the API with it.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and production build |
| `npm test` | Run the Vitest tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | ESLint plus the API-auth guard (`scripts/check-api-auth.mjs`) |
| `npm run format` | Format source with Prettier |
| `npm run preview` | Preview the production build locally |
| `npm run gen-api` | Regenerate `src/lib/api/` from `openapi/sunhouse-v1.json` |
| `npm run api:snapshot` | Re-download the OpenAPI snapshot (override the source with `SUNHOUSE_OPENAPI_URL`) |

After an API route change, run `api:snapshot` then `gen-api` and commit both together.

## Deploy

Netlify builds `npm run build` and publishes `dist/` on every push to `main`. Other branches get deploy previews. `public/_redirects` serves `index.html` for deep links such as `/history`.

## Security

No secrets are committed; `.env*` and `*.har` are gitignored. The API key is a per-deployment value injected at build time.
