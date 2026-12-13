# Sunhouse web app: agent guide

Vite + React + TypeScript dashboard for a hybrid solar inverter. This file adds to the owner's standard in `~/Documents/engineering-standard/` (`core.md`, `web.md`, `api.md`, `tooling.md`) and never loosens it. Read those before writing code.

## Commands

| Task | Command |
| --- | --- |
| Dev server | `npm run dev` |
| Build (typecheck + bundle) | `npm run build` |
| Typecheck only | `npx tsc -b` |
| Lint (ESLint + api-auth guard) | `npm run lint` |
| All tests | `npm test` (`npx vitest run`) |
| Single test file | `npx vitest run path/to/file.test.ts` |
| Regenerate API client | `npm run gen-api` |
| Refresh the OpenAPI snapshot | `npm run api:snapshot` |

Run only the tests your change affects. The full suite runs once per plan phase or in CI.
A task is done when `npx tsc -b`, `npm run lint` and the affected tests pass. Report the output.

## Layout

```
src/app/                 routes, providers, composition: one-line re-exports of feature screens
src/features/<feature>/  a feature's screens, hooks, api wrappers, types and tests
src/shared/              code used by two or more features (ui, styles, format helpers)
src/lib/api/             generated client (never hand-edited, lint-ignored)
src/api/generated/       old generated schema, lint-ignored, removed with the legacy code
```

- Imports flow one way: `shared` -> `features` -> `app`. Features never import each other; compose them in `src/app/`.
- `src/components`, `src/hooks`, `src/api`, `src/lib/*.ts` and `src/features/load` are **legacy**. They are being replaced by the visual overhaul and are deleted in its Task 14. Legacy code may import anything, and new features may import legacy until then. Don't add new code to legacy folders.
- No barrel files (`export *`). Named exports only; default exports only in `src/app/**` and `*.config.*`.

## Rules the tools enforce

ESLint (`eslint.config.js`) runs typescript-eslint `strictTypeChecked` and `stylisticTypeChecked`, react-hooks, TanStack Query and `eslint-plugin-boundaries`. It also enforces:

- names of 3+ characters (`id-length`; allowed: `i j k _ e x y z id ct`);
- boolean names with an `is|has|can|should|did|will` prefix;
- no bare `true`/`false` arguments in calls with two or more arguments (setters named `set*` are exempt);
- no `export *`; no empty `catch`; files under 400 lines (tests exempt);
- `scripts/check-api-auth.mjs`: no raw `fetch(` and no `Authorization` or `X-Api-Key` strings outside the allow-list at the top of that script. Only the SSE stream may use raw `fetch`; every other call goes through the generated client.

`tsconfig.app.json` turns on `noUncheckedIndexedAccess` and `noImplicitOverride`. Fix indexed access with a real guard, never `!` or a cast.

## Ratchet

`eslint-suppressions.json` holds the violations that existed when the rules were adopted. It may only shrink. Fixing code leaves stale entries: run `npx eslint . --prune-suppressions` and commit the result. Never add entries by hand or run `--suppress-all` to hide new code; fix the code.

## Styling

CSS modules only: `Component.module.css` beside the component. No Tailwind in new code and no inline hex values; colours and spacing come from the CSS custom properties in `src/shared/styles/tokens.css`.

## Branching

Tasks 1-4 of the visual overhaul merge to `main` with no behaviour change, after checking that the live dashboard still arms and streams. Tasks 5-14 run on `feat/visual-overhaul`, are checked on Netlify branch deploy previews, and merge at Task 14.

## Git

Conventional subjects (`feat(area):`, `fix(area):`, `refactor:`, `chore(tooling):`, `docs:`). Refactors go in separate commits from behaviour changes. No `Co-Authored-By: Claude` or "Generated with Claude" lines.
