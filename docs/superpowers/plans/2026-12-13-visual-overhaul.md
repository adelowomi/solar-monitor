# Sunhouse Visual Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single dashboard and its three slide-out panels with Signal / Control room views, a History page and a Settings page. Use CSS modules, the generated hey-api client and TanStack Query, and an alarm that re-arms itself.

**Architecture:** Feature folders (`now`, `alerts`, `history`, `settings`) composed in `src/app/`. The `now` feature owns one pure `deriveHouseState` that both views render from. Alarm, SSE, push and dedupe logic moves into `features/alerts` unchanged, gaining auto-arm and a wake lock. All UI work happens on one branch and cuts over in one merge.

**Tech Stack:** React 19, Vite 8, TypeScript 6, CSS modules, React Router 8.5.4 (library mode), `@hey-api/openapi-ts` 0.99.0 (`@hey-api/client-fetch` + `@tanstack/react-query` plugins), `@tanstack/react-query` 5.108.7, Recharts 3, Vitest + Testing Library, `@fontsource` fonts. API repo: .NET 10 at `~/Documents/sunhouse-api`.

**Spec:** `docs/superpowers/specs/2026-12-13-visual-overhaul-design.md`. Visual reference: the two mockups in `docs/superpowers/specs/assets/`.

## Global Constraints

- Engineering standard applies: `~/Documents/engineering-standard/core.md`, `web.md`, `api.md`, `tooling.md`. Names ≥3 chars, booleans read as questions, no boolean flag arguments, no bare `true`/`false`/`null` at call sites (setters excepted), comments only for why, no empty `catch`.
- Pin every new dependency to the exact version named in this plan (no `^`).
- Styling is CSS modules only (`Component.module.css` beside the component). No Tailwind, no inline hex values. Tokens are CSS custom properties in `src/shared/styles/tokens.css`.
- Signal palette: green `#c8f2a0`, amber `#ffb000`, red `#ff5a3c`, grey for stale (`#c9cdd2`). Ink is near-black of the same hue. Cards are `rgba(255,255,255,.55)`. Font: Space Grotesk. Huge numerals about 104 px on phones and about 230 px on laptops.
- Control room palette: background `#07090c`, panels `#0d1117`, borders `#1d232c`, green `#3ddc84`, amber `#ffb84d`, red `#ff6b57`, load violet `#c7a6ff`. Labels in JetBrains Mono (uppercase, tracked), body in Inter.
- Layout targets: phones from 360 px wide; laptops at the 1280 × 800 reference. On phones, an outage must show state, hours left and the shed instruction without scrolling.
- Routes: `/` (Now), `/history`, `/settings`. `public/_redirects` holds `/* /index.html 200`.
- Staleness: the reading is stale when `ageSeconds + secondsSinceFetch > 180`, or the current-reading query is in error.
- State precedence: `stale` > `fault` > `battery_shed` > `battery_ok` > `grid_on`.
- Only the SSE stream (`/api/events/stream`) may use raw `fetch`. Every other call goes through the generated client in `src/lib/api/`, which is never hand-edited.
- Features never import each other. Shared code lives in `src/shared/`, and composition happens in `src/app/`.
- Run only affected tests per task: `npx vitest run <paths>`. Run the full suite (`npm test`) once, in Task 14.
- Commits use conventional subjects, with no Claude co-author or "Generated with" lines. Refactor commits are separate from behaviour commits.
- Branching: Tasks 1–4 merge to `main` (no behaviour change, after verifying the live dashboard still arms and streams). Tasks 5–14 run on branch `feat/visual-overhaul`, checked on Netlify branch deploy previews, and merge at Task 14.

## Review Focus

1. **The grid was off, then readings stop arriving** (laptop wakes from sleep, API down). Expected: the screen goes grey "No live data" and never stays amber or turns green. Test in Task 7.
2. **The grid is off and the forecast or configuration request fails.** Expected: amber with "Can't work out the sunrise budget right now", hours left from configuration when available, and SOC at or below the threshold (default 20%) still turns red. Tests in Task 7.
3. **A browser with settings saved by the old app** (with `batteryCapacityKwh`, `batteryCutoffSocPercent`, `alert*` keys, and `alarmEvents` missing newer types). Expected: no crash, removed keys ignored, new keys defaulted. Test in Task 5.
4. **The browser refuses sound or the wake lock** (`AudioContext.resume` rejects, `navigator.wakeLock` missing or throws). Expected: no crash, the alarm pill shows "click anywhere", and the first pointer or key press arms it. Tests in Task 6.
5. **A deep link or reload on `/history` or `/settings` in production.** Expected: the page loads rather than giving a 404. Verified in Task 4 by asserting `dist/_redirects` exists after build.

---

### Task 1: Type the push endpoints in the API

The push and key endpoints return anonymous objects, so the generated client types them as `unknown`. Keep the wire shape (non-envelope, as today) and give them real schemas.

**Files (repo `~/Documents/sunhouse-api`, branch `feat/typed-push-endpoints`):**
- Create: `Sunhouse.API/Controllers/PushDeviceDto.cs`, `Sunhouse.API/Controllers/PushKeyDto.cs`
- Modify: `Sunhouse.API/Controllers/PushController.cs:14-82`
- Test: `Sunhouse.Tests/PushWireShapeTests.cs`

**Interfaces:**
- Produces: `record PushDeviceDto(int Id, string DeviceId, string? Label, string? UserAgent, DateTime LastSeenAt, bool Enabled, string Endpoint)` and `record PushKeyDto(string PublicKey)`. `Devices` is annotated `[ProducesResponseType<IReadOnlyList<PushDeviceDto>>(200)]` and `Key` is annotated `[ProducesResponseType<PushKeyDto>(200)]`. JSON stays camelCase: `id, deviceId, label, userAgent, lastSeenAt, enabled, endpoint` and `publicKey`.

- [ ] **Step 1: Write the failing test.** `Device_and_key_dtos_serialise_to_the_existing_wire_names`: serialise one `PushDeviceDto` and one `PushKeyDto` with `JsonSerializerDefaults.Web` and assert the exact property-name sets above.
- [ ] **Step 2: Run it.** `dotnet test Sunhouse.Tests --filter FullyQualifiedName~PushWireShapeTests`. Expected: build FAIL (types missing).
- [ ] **Step 3: Implement the DTOs** and switch `Key()` and `Devices()` to return them, keeping the same projection and ordering.
- [ ] **Step 4: Run the test again.** Expected: PASS. Run the full API tests too (`dotnet test Sunhouse.Tests`); expected: all pass.
- [ ] **Step 5: Export the OpenAPI document** as in this repo's earlier sessions. Run the API locally with `ConnectionStrings__Default` set to an unreachable local server and `--urls http://127.0.0.1:5077`, curl `/swagger/v1/swagger.json`, then stop it. Confirm the document contains `PushDeviceDto` and `PushKeyDto`.
- [ ] **Step 6: Commit, merge to `main` and push.** This deploys through GitHub Actions. `git commit -m "feat(push): give push key and device endpoints typed response schemas"`. Confirm the Actions run succeeds.
- [ ] **Step 7: In the web repo, refresh the snapshot.** Replace `openapi/sunhouse-v1.json` with the exported document (`python3 -m json.tool`), run `npm run gen-api`, `npx tsc -b`, and commit `chore(api): refresh OpenAPI snapshot with typed push endpoints`.

### Task 2: Tooling, ratchet and AGENTS.md

**Files:**
- Modify: `tsconfig.app.json`, `eslint.config.js`, `package.json`
- Create: `eslint-suppressions.json` (generated), `scripts/check-api-auth.mjs`, `AGENTS.md`, `CLAUDE.md`

**Interfaces:**
- Produces: `npm run lint` = `eslint . && node scripts/check-api-auth.mjs`. Lint ignores `src/lib/api/**`, `src/api/generated/**` and `dist`.

- [ ] **Step 1: Turn on the stricter compiler flags.** Add `"noUncheckedIndexedAccess": true` and `"noImplicitOverride": true` to `tsconfig.app.json`. Fix the resulting `tsc -b` errors in place; these are real index-access bugs, not suppressions.
- [ ] **Step 2: Install the lint plugins.** `npm i -D -E @tanstack/eslint-plugin-query@5.108.7 eslint-plugin-boundaries@7.4.5`.
- [ ] **Step 3: Rewrite `eslint.config.js`** to the `tooling.md` checklist:
  - typescript-eslint `strictTypeChecked` + `stylisticTypeChecked` (with `parserOptions.projectService`);
  - `id-length` `{ min: 3, exceptions: ["i","j","k","_","e","x","y","z","id","ct"], properties: "never" }`;
  - `@typescript-eslint/naming-convention` for booleans with prefixes `is|has|can|should|did|will`;
  - `no-restricted-syntax` for bare boolean literals as arguments of calls with two or more arguments (callee name not matching `^set`), and for `ExportAllDeclaration`;
  - `max-lines` `{ max: 400, skipBlankLines: true, skipComments: true }` on non-test files;
  - `no-empty`;
  - react-hooks with `rules-of-hooks` as error;
  - the TanStack Query recommended rules;
  - boundaries element types `shared` (`src/shared/**`, `src/lib/**`), `feature` (`src/features/*/**`, captured by name), `app` (`src/app/**`). Rules: shared → shared; feature → shared and the same feature; app → anything.

  Also keep the legacy folders (`src/components`, `src/hooks`, `src/api`) as an element type `legacy`, allowed anything, until Task 14.
- [ ] **Step 4: Ratchet the existing violations.** Run `npx eslint . --suppress-all` to write `eslint-suppressions.json`, then run `npx eslint .`. Expected: 0 errors.
- [ ] **Step 5: Write `scripts/check-api-auth.mjs`.** It walks `src/` (skipping `src/lib/api`, `src/api/generated`, `*.test.*`) and fails on `fetch(` outside an allow-list, and on any `X-Api-Key` or `Authorization` string outside an allow-list. Start the allow-list with the current raw-fetch files (`src/components/Dashboard.tsx`, `src/hooks/useAlertStream.ts`, `src/lib/push.ts`, `src/api/sunhouse.ts`) as a ratchet comment block. Task 14 shrinks it to `src/features/alerts/useAlertStream.ts`.
- [ ] **Step 6: Run the lint script.** `npm run lint`. Expected: exit 0.
- [ ] **Step 7: Write `AGENTS.md`** (under 200 lines) with the dev, build, typecheck (`npx tsc -b`), lint, single-test (`npx vitest run path/to/file.test.ts`), gen-api and api:snapshot commands, the layout above, the CSS-modules rule and the branching rule. `CLAUDE.md` contains only `See AGENTS.md.`
- [ ] **Step 8: Check the live app still works.** `npm run build` passes and `npx vitest run` passes. Commit as three commits: `chore(tooling): stricter tsconfig`, `chore(tooling): strict eslint with ratchet and api-auth guard`, `docs: AGENTS.md`.

### Task 3: Generated client, envelope helpers and query client

**Files:**
- Create: `openapi-ts.config.ts`, `src/lib/api/**` (generated), `src/shared/api/configureApiClient.ts`, `src/shared/api/envelope.ts`, `src/shared/api/envelope.test.ts`, `src/shared/api/queryClient.ts`, `src/shared/env.ts`
- Modify: `package.json` (`gen-api` script and dependencies)

**Interfaces:**
- Produces:
  - `configureApiClient(config: ApiConfig): void`, where `ApiConfig = { baseUrl: string; apiKey: string }`. Calls the generated `client.setConfig({ baseUrl, auth: () => apiKey })`. The generator already emits `security: [{ name: 'X-Api-Key', type: 'apiKey' }]` on every operation (verified 2026-12-13), so the key is sent without a hand-set header.
  - `readApiConfig(): ApiConfig | null`, moved from `src/hooks/useApi.ts` (same env names `VITE_SUNHOUSE_API_BASE`, `VITE_SUNHOUSE_API_KEY`, trailing slash trimmed).
  - `class SunhouseApiError extends Error { code: string; status: number }`, moved from `src/api/sunhouse.ts`.
  - `selectData<T>(envelope: { data?: T | null }): T` throws `SunhouseApiError("EMPTY_RESPONSE", …, 200)` when data is missing. Every envelope query uses it as `select`.
  - `toSunhouseApiError(error: unknown, status: number): SunhouseApiError` maps the envelope's `error.code` and `error.message`, with the existing 401, 403 and 429 messages.
  - `createQueryClient(): QueryClient` with `refetchIntervalInBackground: false` and `retry: 1`.
- Generated names used by later tasks:
  - `getApiV1CurrentOptions`, `getApiV1AnalyticsForecastOvernightOptions`, `getApiV1ConfigurationOptions`, `getApiV1SamplesOptions`;
  - the `getApiV1Analytics*Options` family, `getApiV1DaysOptions`, `getApiV1PollerStatusOptions`;
  - `patchApiV1ConfigurationMutation`, `postApiV1EmailTestMutation`, `postApiV1PollerCredentialsMutation`, `postApiV1PollerRefreshMutation`;
  - `getApiEventsPushKey`, `postApiEventsPushSubscribe`, `deleteApiEventsPushSubscribeMutation`, `getApiEventsPushDevicesOptions`;
  - `postApiEventsPresence`, `getApiV1ExportDaysCsv`.

- [ ] **Step 1: Install the client packages.** `npm i -E @tanstack/react-query@5.108.7` and `npm i -D -E @hey-api/openapi-ts@0.99.0`.
- [ ] **Step 2: Write the generator config.** `openapi-ts.config.ts` has input `openapi/sunhouse-v1.json`, output `src/lib/api`, and plugins `["@hey-api/client-fetch", "@tanstack/react-query"]`. Set `"gen-api": "openapi-ts"` and run it. Keep `openapi-typescript`, `openapi-fetch` and `src/api/generated` in place until Task 14.
- [ ] **Step 3: Write the failing tests** in `envelope.test.ts`:
  - `selectData returns data`: `selectData({ data: 5 })` → `5`.
  - `selectData throws on missing data`: `selectData({ data: null })` throws with `code === "EMPTY_RESPONSE"`.
  - `toSunhouseApiError maps the envelope`: `toSunhouseApiError({ error: { code: "not_found", message: "No samples yet" } }, 404)` gives `code` `"not_found"` and `status` `404`.
  - `toSunhouseApiError maps 401`: `toSunhouseApiError(undefined, 401)` gives code `"UNAUTHORIZED"`.
- [ ] **Step 4: Run them.** `npx vitest run src/shared/api`. Expected: FAIL (module missing).
- [ ] **Step 5: Implement** `envelope.ts`, `configureApiClient.ts`, `queryClient.ts` and `env.ts` to the interfaces above.
- [ ] **Step 6: Run them again.** Expected: PASS. `npx tsc -b` and `npm run lint` pass.
- [ ] **Step 7: Commit.** `feat(api): generated hey-api client with TanStack Query options and envelope helpers`. Nothing uses the client yet, so this is safe to merge to `main`.

### Task 4: App shell, routing, tokens and fonts

Start branch `feat/visual-overhaul` here.

**Files:**
- Create:
  - `src/app/main.tsx`, `src/app/App.tsx`, `src/app/AppShell.tsx`, `src/app/AppShell.module.css`, `src/app/TopBar.tsx`, `src/app/TopBar.module.css`, `src/app/TabBar.tsx`, `src/app/TabBar.module.css`, `src/app/ConfigMissing.tsx`, `src/app/AppShell.test.tsx`;
  - `src/shared/styles/tokens.css`, `src/shared/styles/global.css`;
  - `src/shared/ui/SegmentedControl.tsx`, `src/shared/ui/SegmentedControl.module.css`;
  - `public/_redirects`.
- Modify: `index.html` (entry `src/app/main.tsx`), `package.json`.
- Delete: `src/main.tsx`, `src/App.tsx` (replaced).

**Interfaces:**
- Consumes: `readApiConfig`, `configureApiClient`, `createQueryClient` (Task 3).
- Produces:
  - `SegmentedControl<Value extends string>(props: { label: string; options: { value: Value; label: string }[]; value: Value; onChange: (value: Value) => void })`, rendered as a `radiogroup` with `radio` options (labelled by `label`).
  - `AppShell` renders `TopBar` (brand, `viewSwitch?: ReactNode`, nav links History and Settings, `alarmPill: ReactNode`), `<Outlet/>` and `TabBar` (Now, History, Settings, as `NavLink`s; shown under 768 px via CSS).
  - Routes: `/` → `NowRoute`, `/history` → `HistoryRoute`, `/settings` → `SettingsRoute`. These are placeholder components in `src/app/routes.tsx` that later tasks replace with the feature pages.
- `tokens.css` defines the Global Constraints palettes as `--signal-green`, `--signal-amber`, `--signal-red`, `--signal-grey`, `--control-bg`, `--control-panel`, `--control-border`, `--control-green`, `--control-amber`, `--control-red`, `--control-load`, and `--font-signal`, `--font-mono`, `--font-body`.

- [ ] **Step 1: Install router and fonts.** `npm i -E react-router@8.5.4 @fontsource/space-grotesk@5.3.1 @fontsource/inter@5.3.2 @fontsource/jetbrains-mono@5.3.1`. Import the weights 400, 500 and 700 (Space Grotesk), 400, 500 and 600 (Inter), and 400 and 600 (JetBrains Mono) in `global.css`.
- [ ] **Step 2: Write the failing test** `AppShell.test.tsx` with `MemoryRouter`:
  - `renders the Now page at / and History at /history`: `getByRole("link", { name: "History" })` exists. Navigating to `/history` renders `getByRole("heading", { name: "History" })`.
  - `shows the config-missing screen when env is absent`: `App` with `readApiConfig` mocked to `null` renders `getByText(/VITE_SUNHOUSE_API_BASE/)`.
- [ ] **Step 3: Run it.** `npx vitest run src/app`. Expected: FAIL.
- [ ] **Step 4: Implement the shell.** `App` calls `configureApiClient` once (module scope after `readApiConfig`), provides `QueryClientProvider`, and uses `createBrowserRouter`/`RouterProvider` with `AppShell` as the layout route. Add `public/_redirects` containing `/* /index.html 200`.
- [ ] **Step 5: Run the test again.** Expected: PASS. Run `npm run build` and verify `test -f dist/_redirects` exits 0.
- [ ] **Step 6: Commit.** `feat(shell): app shell with routes, tokens, self-hosted fonts and SPA fallback`.

### Task 5: Move the alerts feature and device settings

Pure move plus API switch. Logic is unchanged unless stated.

**Files:**
- Move to `src/features/alerts/`:
  - `src/lib/alarm.ts` → `alarm.ts`
  - `src/lib/sse.ts` (+test) → `sse.ts`
  - `src/lib/seen.ts`, `src/lib/seen-idb.ts` (+tests) → same names
  - `src/api/events.ts` (+test) → `events.ts`
  - `src/hooks/useAlertStream.ts` → `useAlertStream.ts`
  - `src/hooks/useNotifications.ts` → `useNotifications.ts`
  - `src/lib/push.ts` → `push.ts`
  - `src/components/AlarmBanner.tsx` → `AlarmBanner.tsx` (+ `AlarmBanner.module.css`, restyled)
- Create: `src/shared/alertEvent.ts`, `src/shared/deviceSettings.ts`, `src/shared/deviceSettings.test.ts`, `src/features/alerts/useAlarm.ts`
- Modify: `useAlertStream.ts` (presence via `postApiEventsPresence`), `push.ts` (key and subscribe via `getApiEventsPushKey`, `postApiEventsPushSubscribe` and `deleteApiEventsPushSubscribe`)

**Interfaces:**
- Produces:
  - `src/shared/alertEvent.ts`: `ALERT_EVENT_TYPES`, `AlertEventType`, `AlarmTone`, `AlertEvent`, `AlertEventSample` (moved from `src/api/types.ts` and `src/api/events.ts`). It also defines the alarm types the `now` and `settings` features read, so they never import `alerts`:
    - `AlarmStatus = "armed" | "armed_reconnecting" | "needs_gesture" | "never_armed"`;
    - `AutoArmOutcome = "armed_without_click" | "needed_click"`;
    - `WakeLockStatus = "held" | "unsupported" | "refused" | "idle"`;
    - `AlarmSummary = { status: AlarmStatus; isStreamConnected: boolean; soundingEvents: AlertEventType[]; pushDeviceCount: number | null }`.
  - `src/shared/deviceSettings.ts`:
    - `DeviceSettings = { alarmArmIntent: boolean; alarmDurationSeconds: number; alarmVolume: number; alarmEvents: Record<AlertEventType, AlarmEventSetting>; defaultView: NowView; wakeLockPreference: "device_default" | "on" | "off" }`, where `NowView = "signal" | "control"`;
    - `DEFAULT_DEVICE_SETTINGS`, with the alarm defaults copied from today's `DEFAULT_SETTINGS`, `defaultView: "signal"` and `wakeLockPreference: "device_default"`;
    - `mergeStoredSettings(stored: unknown): DeviceSettings`;
    - `useDeviceSettings(): { settings: DeviceSettings; updateSettings: (patch: Partial<DeviceSettings>) => void }`, keeping storage key `sunhouse_settings`.
  - `useAlarm(options: { apiBase: string; apiKey: string; settings: DeviceSettings; onArmIntent: () => void }): AlarmController`:
    - `AlarmController = { alarm: Alarm; status: AlarmStatus; isStreamConnected: boolean; isPushUnavailable: boolean; activeAlert: AlertEvent | null; recentEvents: AlertEvent[]; arm: () => Promise<void>; testAlarm: () => void; dismiss: () => void }`. Task 6 adds `lastAutoArmOutcome: AutoArmOutcome | null` and `wakeLockStatus: WakeLockStatus`.

    It absorbs Dashboard's arming, push-check-on-mount and notify wiring. `recentEvents` holds this session's stream events, newest first, capped at 50.

- [ ] **Step 1: Write the failing tests** in `deviceSettings.test.ts`:
  - `drops keys the new app no longer has`: `mergeStoredSettings({ batteryCapacityKwh: 32, batteryCutoffSocPercent: 10, alertGridLost: true, alarmVolume: 0.5 })` has no `batteryCapacityKwh`, `batteryCutoffSocPercent` or `alertGridLost` keys, and `alarmVolume === 0.5`.
  - `fills alarm events added later`: stored `alarmEvents: { grid_lost: { sound: false, tone: "chime" } }` gives `load_added` equal to the default and `grid_lost` as stored.
  - `survives garbage`: `mergeStoredSettings("nope")` and `mergeStoredSettings(null)` equal `DEFAULT_DEVICE_SETTINGS`.
- [ ] **Step 2: Run them.** `npx vitest run src/shared/deviceSettings.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `deviceSettings.ts` by picking only known keys, then do the moves with `git mv` so history follows. Update imports. Switch the raw push and presence fetches to the generated functions with `throwOnError: true`, and keep the existing best-effort catch-and-log behaviour. Replace the bare `catch {}` comments with `console.warn` plus structured context.
- [ ] **Step 4: Run the moved and new tests.** `npx vitest run src/features/alerts src/shared`. Expected: PASS. `npx tsc -b` passes. Shrink the `check-api-auth` allow-list by `src/lib/push.ts`.
- [ ] **Step 5: Commit, in two parts.** First `refactor(alerts): move alert stream, alarm, push and dedupe into features/alerts`. Then `feat(settings): device settings drop server-owned battery keys`.

### Task 6: Auto-arm, wake lock and the alarm pill

**Files:**
- Create: `src/features/alerts/useAutoArm.ts`, `src/features/alerts/useAutoArm.test.ts`, `src/features/alerts/useWakeLock.ts`, `src/features/alerts/useWakeLock.test.ts`, `src/features/alerts/AlarmPill.tsx`, `src/features/alerts/AlarmPill.module.css`, `src/features/alerts/AlarmPill.test.tsx`
- Modify: `src/features/alerts/useAlarm.ts` (wire both hooks in)

**Interfaces:**
- Consumes: `Alarm` (`unlock(): Promise<boolean>`, `isArmed()`, `onStateChange`), `DeviceSettings`.
- Produces:
  - `useAutoArm(options: { alarm: Alarm; isArmIntended: boolean }): { lastLoadOutcome: AutoArmOutcome | null }`, with the outcome stored in `localStorage` key `sunhouse_autoarm_last_load`. Behaviour:
    - on mount with intent, call `unlock()` and record the outcome;
    - on failure, add one-shot `pointerdown` and `keydown` listeners on `document` that call `unlock()`;
    - on `onStateChange(false)` while intended, or on `visibilitychange` to visible while not armed, call `unlock()`, and if that fails, re-add the gesture listeners;
    - remove all listeners on unmount and once armed.
  - `useWakeLock(options: { isActive: boolean }): { status: WakeLockStatus }`. Requests `navigator.wakeLock.request("screen")` while active and visible, and re-requests on `visibilitychange`.
  - `resolveWakeLockActive(preference: DeviceSettings["wakeLockPreference"], isFinePointer: boolean): boolean`. With `device_default` it follows `isFinePointer` (`matchMedia("(pointer: fine)")`).
  - `AlarmPill(props: { status: AlarmStatus; isPushUnavailable: boolean; onArm: () => void; onTest: () => void })`. Copy:
    - `armed`: "Alarm armed on this computer";
    - `armed_reconnecting`: "Alarm armed · reconnecting";
    - `needs_gesture`: "Alarm off — click anywhere to re-arm" (red);
    - `never_armed`: "Enable alarm";
    - when push is unavailable, add the line "Push unavailable — you'll only be alerted while this tab is open".

- [ ] **Step 1: Write the failing tests**, using a fake `Alarm` whose `unlock` resolves to a queued value:
  - `arms on load when the browser allows it`: `unlock` resolves `true`, so `lastLoadOutcome` is `"armed_without_click"`.
  - `waits for any click when blocked`: `unlock` resolves `false` then `true`. `lastLoadOutcome` is `"needed_click"`. `fireEvent.pointerDown(document)` calls `unlock` a second time. A further `pointerDown` does not call it again.
  - `survives unlock throwing`: `unlock` rejects, giving no throw, outcome `"needed_click"` and listeners attached.
  - `re-arms when the context is suspended`: emit `onStateChange(false)` and expect `unlock` to be called.
  - `does nothing without intent`: `isArmIntended` is unset, so `unlock` is not called.
  - `useWakeLock`: `unsupported` when `navigator.wakeLock` is undefined; `refused` when `request` rejects; `held` when it resolves.
  - `resolveWakeLockActive`: `("device_default", isFinePointer)` follows `isFinePointer`, `"on"` gives active and `"off"` gives inactive.
  - `AlarmPill`: each status renders its exact copy (`getByRole("button", { name: /click anywhere to re-arm/ })` for `needs_gesture`).
- [ ] **Step 2: Run them.** `npx vitest run src/features/alerts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the three units and wire them into `useAlarm` (status `needs_gesture` = intent and not armed).
- [ ] **Step 4: Run them again.** Expected: PASS. `npx tsc -b` passes.
- [ ] **Step 5: Commit.** `feat(alerts): auto-arm on load or first interaction, re-arm after suspend, keep screen awake`.

### Task 7: House state model and data hook

**Files:**
- Move: `src/features/load/loadRunway.ts`, `src/features/load/loadSteps.ts` (+tests) → `src/features/now/`
- Create: `src/features/now/houseState.ts`, `src/features/now/houseState.test.ts`, `src/features/now/useHouseData.ts`

**Interfaces:**
- Consumes: `computeLoadRunway`, `findLoadSteps` (existing), generated query options (Task 3), `selectData`.
- Produces:
  - `HouseReading = { socPercent: number; loadKw: number; solarKw: number; batteryPowerKw: number; gridVoltage: number; loadPercentage: number; heatSinkC: number; batteryVoltage: number; todaySolarKwh: number; takenAt: Date }`.
  - `BatteryBudget = LoadBudget | { kind: "unknown" }`.
  - `HouseState =`
    - `{ kind: "stale"; lastReadingAt: Date | null }`
    - `| { kind: "fault"; faultId: number; reading: HouseReading }`
    - `| { kind: "grid_on"; reading: HouseReading }`
    - `| { kind: "battery_ok"; reading: HouseReading; hoursLeft: number | null; budget: BatteryBudget }`
    - `| { kind: "battery_shed"; reading: HouseReading; hoursLeft: number | null; budget: BatteryBudget; reason: "over_budget" | "low_battery" }`
  - `HouseInputs = { reading: CurrentReadingDto | null; readingFetchedAt: Date | null; isReadingFailing: boolean; forecast: OvernightForecastDto | null; configuration: Pick<ConfigurationDto, "lowBatterySocThreshold" | "batteryNominalKwh" | "batteryCutoffSocPercent" | "loadAddedThresholdKw"> | null }`.
  - `deriveHouseState(inputs: HouseInputs, now: Date): HouseState`.
  - `STALE_AFTER_SECONDS = 180`; `DEFAULT_LOW_BATTERY_SOC = 20`.
  - `useHouseData(): { state: HouseState; samples: SamplePointDto[]; loadSteps: LoadStep[]; forecast: OvernightForecastDto | null; todaySolar: SamplePointDto[]; weekGridUptimePercent: number | null }`. Polls:
    - current every 30 s;
    - samples (last 60 min, max 240 points) every 30 s;
    - forecast every 60 s;
    - configuration once (stale time 10 min);
    - `todaySolar` (samples from local midnight, max 96 points) every 5 min;
    - `weekGridUptimePercent` from `getApiV1DaysOptions` for the last 7 days, as `sum(gridOnHours) / sum(gridOnHours + gridOffHours) × 100`, every 30 min. It is null when there are no hours.
- Hours left when the forecast is missing: `max(0, soc − cutoff) / 100 × nominal / discharge`, or null when configuration is also missing or the battery isn't discharging.

- [ ] **Step 1: Write the failing tests** in `houseState.test.ts`. Use a fixture builder `readingWith(overrides)` from a base off-grid reading (SOC 42, load 1.6, battery −1.6, solar 0, faultId 0, ageSeconds 5), fetched at `now`, with forecast `{ availableBatteryKwh: 10.24, hoursTillSunrise: 9.33 }` and configuration `{ lowBatterySocThreshold: 20, batteryNominalKwh: 32, batteryCutoffSocPercent: 10, loadAddedThresholdKw: 0.3 }`:
  - `stale when no reading`: `kind === "stale"`, `lastReadingAt === null`.
  - `stale when the reading is old`: ageSeconds 170, fetched 20 s before `now` → `stale`.
  - `stale beats everything`: `isReadingFailing` with a faulted, off-grid reading → `stale`.
  - `fault beats battery states`: faultId 7 → `{ kind: "fault", faultId: 7 }`.
  - `grid on`: gridOn → `grid_on`.
  - `over budget sheds`: the base inputs → `battery_shed`, `reason: "over_budget"`, `hoursLeft` ≈ 6.4.
  - `within budget is ok`: load 0.8, battery −0.8 → `battery_ok`.
  - `solar covering is ok with no hours`: solar 1.2, battery +0.1 → `battery_ok`, `hoursLeft: null`, `budget.kind === "solar_helping"`.
  - `low battery sheds even within budget`: SOC 19, load 0.3 → `battery_shed`, `reason: "low_battery"`.
  - `no forecast stays amber with config runway`: forecast null, load 0.8, battery −0.8 → `battery_ok`, `budget.kind === "unknown"`, `hoursLeft` ≈ 12.8 (0.32 × 32 / 0.8).
  - `no forecast and no config`: both null, SOC 50 → `battery_ok`, `hoursLeft: null`, `budget.kind === "unknown"`.
  - `no config falls back to 20%`: configuration null, SOC 18 → `battery_shed`, `reason: "low_battery"`.
- [ ] **Step 2: Run them.** `npx vitest run src/features/now/houseState.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `deriveHouseState` (reusing `computeLoadRunway` for the forecast path) and `useHouseData`. The `useHouseData` failure flag is the current query's `isError`, and `readingFetchedAt` comes from `dataUpdatedAt`.
Add one more test in `houseState.test.ts` covering the exported pure helper `gridUptimePercent(days: Pick<DailyStatDto, "gridOnHours" | "gridOffHours">[]): number | null`: `[{on 18, off 6}, {on 12, off 12}]` gives `62.5`, and `[]` gives `null`.

- [ ] **Step 4: Run the tests again.** `npx vitest run src/features/now`. Expected: PASS, including the moved load tests.
- [ ] **Step 5: Commit, in two parts.** First `refactor(now): move load runway and steps into the now feature`. Then `feat(now): house state model with stale, fault and budget-unknown handling`.

### Task 8: Signal view

**Files:**
- Create in `src/features/now/signal/`: `SignalView.tsx` + `.module.css`, `ShedPanel.tsx` + `.module.css`, `LoadMeter.tsx` + `.module.css`, `ReadingsCard.tsx` + `.module.css`, `SignalView.test.tsx`
- Create: `src/features/now/LoadChart.tsx` + `.module.css` (shared by both views, restyled from `features/load/components/LoadSparkline.tsx`, which is deleted)
- Delete: `src/features/load/components/*`

**Interfaces:**
- Consumes: `HouseState`, `LoadStep`, `SamplePointDto`.
- Produces:
  - `SignalView(props: { state: HouseState; samples: SamplePointDto[]; loadSteps: LoadStep[]; todaySolar: SamplePointDto[]; weekGridUptimePercent: number | null })`. In `grid_on`, the laptop right column shows the readings card, "Sun today" (a chart of `generationPowerKw` from `todaySolar` with `todaySolarKwh`) and "Grid this week" (on N% of the time, omitted when null). The root carries `data-house-state={state.kind}`, which drives the palette tokens.
  - `LoadChart(props: { samples: SamplePointDto[]; budgetKw: number | null; tone: "signal" | "control" })`.
- Copy (exact):
  - stale: "No live data", with "Last reading HH:MM" or "No reading yet";
  - fault: "Inverter fault #N";
  - grid_on: headline battery %, with "Battery charging. Use what you like." when charging, otherwise "Running on grid power.";
  - battery_ok: headline hours left (with "h left") or battery % when null. Sentence: "Runs out about HH:MM. Sunrise is HH:MM." / "On track for sunrise (HH:MM). Room for X more." / "Solar is covering the house" / "Can't work out the sunrise budget right now";
  - battery_shed: panel "Switch something off" with "About X kW." plus, if a step is recent, "Something big came on at HH:MM.". For low battery: "Battery is low (N%). Switch off everything you can.".
  - The meter legend reads "White line: stay under X kW to reach sunrise".

- [ ] **Step 1: Write the failing tests** in `SignalView.test.tsx`:
  - `shed state shows the instruction without scrolling content order`: the first `heading` is the hours-left value. `getByText("Switch something off")` is present. `getByText(/About 0.50 kW/)` is present.
  - `stale state never shows a battery headline`: `getByText("No live data")` is present and `queryByText(/h left/)` is null.
  - `budget unknown says so`: `getByText("Can't work out the sunrise budget right now")`.
  - `root carries the state`: the container's first child has `data-house-state="battery_shed"`.
- [ ] **Step 2: Run them.** `npx vitest run src/features/now/signal`. Expected: FAIL.
- [ ] **Step 3: Implement**, matching `assets/2026-12-13-directions-mockup.html` (option C) for phones and `assets/2026-12-13-desktop-mockup.html` for the Signal laptop layout. Two columns at ≥1024 px; on phones the shed panel sits directly under the sentence.
- [ ] **Step 4: Run the tests again.** Expected: PASS. Open the Netlify preview at 360 px and 1280 px wide and compare it with the mockups.
- [ ] **Step 5: Commit.** `feat(now): Signal view`.

### Task 9: Control room view

**Files:**
- Create in `src/features/now/control/`: `ControlRoomView.tsx` + `.module.css`, `EnergyFlow.tsx` + `.module.css`, `KeyCells.tsx` + `.module.css`, `EventLog.tsx` + `.module.css`, `AlarmPanel.tsx` + `.module.css`, `ControlRoomView.test.tsx`

**Interfaces:**
- Consumes: `HouseState`, `LoadChart`, `AlertEvent`.
- Produces:
  - `ControlRoomView(props: { state: HouseState; samples: SamplePointDto[]; recentEvents: AlertEvent[]; alarmSummary: AlarmSummary })`.
- The key cells for the battery states are BATTERY, RUNWAY, HOUSE, BUDGET. For `grid_on` they are SOLAR, BATTERY, HOUSE, GRID, as in the mockup. The shed banner reads "SHED X kW". The event log lines are `HH:MM TYPE_UPPERCASE title`, newest first, with "No alerts since this page opened" when empty.

- [ ] **Step 1: Write the failing tests:**
  - `shed banner appears only when shedding`: in the shed state `getByText(/SHED 0.50 kW/)` is present; in `grid_on` it is absent.
  - `event log lists newest first`: with two events, the first `listitem` text contains the later time.
  - `empty log says so`: `getByText("No alerts since this page opened")`.
  - `stale shows no readings`: `getByText("No live data")` is present and no `RUNWAY` cell exists.
- [ ] **Step 2: Run them.** `npx vitest run src/features/now/control`. Expected: FAIL.
- [ ] **Step 3: Implement** to match the Control room mockups. Laptop columns are `330px 1fr 300px`; on phones the blocks stack in the order status, flow, banner, cells, chart, alarm, log.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(now): Control room view`.

### Task 10: Now page and app wiring

**Files:**
- Create: `src/features/now/NowPage.tsx` + `.module.css`, `src/features/now/NowPage.test.tsx`, `src/features/now/ViewSwitch.tsx`
- Modify: `src/app/routes.tsx`, `src/app/AppShell.tsx` (mount `useAlarm`, `AlarmPill`, `AlarmBanner`; pass `recentEvents` and `alarmSummary` to Now)

**Interfaces:**
- Consumes: `useHouseData`, `SignalView`, `ControlRoomView`, `useDeviceSettings`, `AlarmController`.
- Produces:
  - `NowPage(props: { recentEvents: AlertEvent[]; alarmSummary: AlarmSummary })`, which reads `settings.defaultView`.
  - `ViewSwitch(props: { view: NowView; onChange: (view: NowView) => void })`, a `SegmentedControl` labelled "View" with options "Signal" and "Control room".

  The switch writes `defaultView`, so the view is remembered per device. The `TopBar` shows `ViewSwitch` on `/` only.

- [ ] **Step 1: Write the failing tests:**
  - `opens on Signal by default`: the Signal root is present.
  - `switching to Control room persists`: click `getByRole("radio", { name: "Control room" })`, check that `localStorage.sunhouse_settings` contains `"defaultView":"control"`, re-render, and the Control room root is present.
  - Both use a `QueryClient` seeded with a current reading.
- [ ] **Step 2: Run them.** `npx vitest run src/features/now/NowPage.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the page and wiring.
- [ ] **Step 4: Run them again.** Expected: PASS. In the preview, arm, reload and confirm the pill shows "click anywhere" and that one click arms it. Use the test alarm.
- [ ] **Step 5: Commit.** `feat(now): Now page with per-device view switch and alarm pill`.

### Task 11: History page

**Files:**
- Create: `src/features/history/HistoryPage.tsx` + `.module.css`, plus one file each under `src/features/history/sections/`: `ConsumptionSection.tsx`, `SolarHistorySection.tsx`, `SavingsSection.tsx`, `OutagesSection.tsx`, `BatteryHealthSection.tsx`, `ForecastSection.tsx`, `PerformanceSection.tsx`, `StringsSection.tsx`, `RecordsSection.tsx`. Each section has its own `.module.css`. Also `src/features/history/HistoryPage.test.tsx`.
- Modify: `src/app/routes.tsx`

**Interfaces:**
- Consumes: the `getApiV1Analytics*Options`, `getApiV1DaysOptions`, `getApiV1ExportDaysCsv` (for the CSV link URL, built from `client.getConfig().baseUrl`) and `selectData` functions.
- Produces: `HistoryPage()`, with a `SegmentedControl` labelled "Section" over the nine sections and the query param `?section=` kept in the URL.
- Each section ports the matching tab from `src/components/InsightsPanel.tsx` (same endpoints, same figures) in Control room styling. The page heading is "History".

- [ ] **Step 1: Write the failing tests:**
  - `every section is reachable`: there are 9 `radio`s named Consumption, Solar history, Savings, Outages, Battery health, Overnight forecast, Performance, PV strings, Records.
  - `deep link opens a section`: at `/history?section=outages` with a seeded heatmap query, `getByRole("heading", { name: /When outages start/ })` is present.
  - `errors are shown, not swallowed`: a failing records query shows `getByRole("alert")` with the error message.
- [ ] **Step 2: Run them.** `npx vitest run src/features/history`. Expected: FAIL.
- [ ] **Step 3: Implement** the page and sections. Each file stays under 400 lines.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(history): History page replacing the Insights panel`.

### Task 12: Settings page

**Files:**
- Create in `src/features/settings/`:
  - `SettingsPage.tsx` + `.module.css`;
  - `DeviceSection.tsx`, `AutoArmGuide.tsx`, `PushDevices.tsx`;
  - `HomeSystemSection.tsx`, `AlertsSection.tsx`, `EmailSection.tsx`, `WebhookSection.tsx`, `PollerSection.tsx`, each with its own `.module.css`;
  - `useConfigurationForm.ts`;
  - `SettingsPage.test.tsx`.
- Modify: `src/app/routes.tsx`, `src/app/AppShell.tsx` (pass the alarm props in)

**Interfaces:**
- Consumes:
  - `useDeviceSettings`;
  - `getApiV1ConfigurationOptions`, `patchApiV1ConfigurationMutation`, `postApiV1EmailTestMutation`;
  - `getApiV1PollerStatusOptions`, `postApiV1PollerCredentialsMutation`, `postApiV1PollerRefreshMutation`;
  - `getApiEventsPushDevicesOptions`, `deleteApiEventsPushSubscribeMutation`;
  - `AutoArmOutcome`, `WakeLockStatus` (Task 5, `src/shared/alertEvent.ts`).
- Produces:
  - `SettingsPage(props: { onTestAlarm: () => void; lastAutoArmOutcome: AutoArmOutcome | null; wakeLockStatus: WakeLockStatus })`.
  - `useConfigurationForm(): { draft: ConfigurationDto | null; setDraft: (patch: Partial<ConfigurationDto>) => void; save: (fields: (keyof UpdateConfigurationRequest)[]) => Promise<void>; isSaving: boolean; saveError: string | null }`. It sends only the named fields. Recipients are sent as `recipients: string[]`.
- Groups and fields are exactly as in the spec's Settings section, carrying over every field from today's `ConfigPanel.tsx` tabs and `SettingsSheet.tsx` except the removed local battery fields. The auto-arm guide shows `lastAutoArmOutcome` as "On the last load, the alarm armed by itself" or "On the last load, the alarm needed a click", plus per-browser steps for Chrome, Safari and Firefox. On Firefox it also shows `navigator.getAutoplayPolicy("audiocontext")` when that function exists.

- [ ] **Step 1: Write the failing tests:**
  - `saves home system fields`: change `getByLabelText("Inverter cutoff")` to 12 and click Save in that group. The PATCH body includes `batteryCutoffSocPercent: 12` and no email fields.
  - `recipients round-trip as a list`: type "a@x.com, b@x.com" into `getByLabelText("Recipient emails")` and save. The body has `recipients: ["a@x.com", "b@x.com"]`.
  - `revoking a push device calls delete`: clicking `getByRole("button", { name: /Revoke/ })` fires the delete with that endpoint.
  - `guide reports last load`: with `lastAutoArmOutcome="needed_click"`, `getByText(/needed a click/)` is present.
  - `save failure is visible`: a 400 response shows `getByRole("alert")`.
- [ ] **Step 2: Run them.** `npx vitest run src/features/settings`. Expected: FAIL.
- [ ] **Step 3: Implement** the page and sections.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(settings): single Settings page replacing three panels`.

### Task 13: Browser notification and refresh parity

Today's header has a browser-notification toggle and a manual refresh. Keep both.

**Files:**
- Modify: `src/features/settings/DeviceSection.tsx` (notification permission and toggle via `useNotifications` passed from app), `src/app/TopBar.tsx` (refresh button that calls `queryClient.invalidateQueries()`), `src/app/TopBar.test.tsx` (create)

**Interfaces:**
- Consumes: `useNotifications` (moved in Task 5), `QueryClient`.

- [ ] **Step 1: Write the failing test.** `refresh refetches`: clicking `getByRole("button", { name: "Refresh" })` calls `invalidateQueries` (spy).
- [ ] **Step 2: Run it.** `npx vitest run src/app/TopBar.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** both.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shell): keep refresh and browser-notification controls`.

### Task 14: Cutover

**Files:**
- Delete:
  - `src/components/**`, `src/hooks/usePolling.ts`, `src/hooks/useApi.ts`, `src/hooks/useSettings.ts` (+test), `src/api/**`, `src/lib/derive.ts` (+test), `src/lib/format.ts` (move what's still used to `src/shared/format.ts` first), `src/features/load/`, `src/index.css`;
  - `tailwind.config.js`, `postcss.config.js`.
- Modify:
  - `package.json`: remove `tailwindcss`, `postcss`, `autoprefixer`, `openapi-fetch`, `openapi-typescript`, `crypto-js`, `@types/crypto-js` and `qs`/`@types/qs` if unused;
  - `eslint.config.js`: drop the `legacy` element;
  - `scripts/check-api-auth.mjs`: the allow-list becomes `src/features/alerts/useAlertStream.ts` only;
  - `README.md`: architecture and feature list.

- [ ] **Step 1: Delete** the legacy code and dependencies. Then `npx eslint . --prune-suppressions`.
- [ ] **Step 2: Run every check.** `npx tsc -b && npm run lint && npm test && npm run build`. Expected: all pass, and the suppressions file is smaller than at Task 2.
- [ ] **Step 3: Check that nothing legacy is left.** `grep -rn "tailwind\|Fraunces\|usePolling\|openapi-fetch" src index.html package.json`. Expected: no matches.
- [ ] **Step 4: Check the Netlify preview by hand:**
  - phone 360 px and laptop 1280 px, both views;
  - reload `/history` and `/settings` directly;
  - arm, reload, one click re-arms;
  - put the laptop to sleep and wake it: the pill recovers or asks for a click;
  - with the inverter's grid input on, grid_on is green.
- [ ] **Step 5: Commit, merge and push.** Commit `refactor: remove the legacy dashboard, panels, Tailwind and openapi-fetch`, merge `feat/visual-overhaul` to `main` with `--no-ff`, push, and confirm the Netlify deploy is `ready`.
