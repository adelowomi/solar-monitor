# Sunhouse visual overhaul: design

Date: 2026-12-13 · Status: approved by owner 2026-12-13
Mockups: [`assets/2026-12-13-directions-mockup.html`](assets/2026-12-13-directions-mockup.html) (phone, three directions; "C · Signal" and "B · Control room" are the chosen ones) and [`assets/2026-12-13-desktop-mockup.html`](assets/2026-12-13-desktop-mockup.html) (laptop, both views, both states). Open them in a browser; they are the visual reference for this document.

## Intent

Sunhouse monitors a home solar inverter in Lagos where the grid fails often. The battery must last until mains returns, and the inverter shuts off at 10% SOC. Two moments matter:

1. **A calm glance** when all is well.
2. **An outage**, when everyone in the house needs to know at once how long the battery will last and whether to switch things off.

The current UI treats both the same, spreads settings over three slide-out panels, and its code is organised by layer rather than by feature. The overhaul makes the state readable from across a room, keeps a dense "instrument panel" for the owner, and makes the in-tab alarm stay armed with as little human effort as browsers allow. Laptops are often left open on the dashboard purely to keep the alarm armed.

## Goals

- **Signal view** (default): the whole screen is the state colour, with one huge number and one plain sentence. You can read it from the sofa.
- **Control room view**: a dark, dense panel with every reading, the live energy flow, the load chart against the sunrise budget, and the event log. Switchable at any time from the top bar on every device; **each device remembers its own choice**.
- Works phone-first (360 px and up) and on laptops (1280 × 800 is the reference), per the mockups.
- **Auto-arm**: the alarm re-arms itself whenever the browser allows it, and otherwise on the first interaction anywhere on the page (details below).
- One **Settings** page and one **History** page replace the three panels (Insights, API settings, Local settings).
- Code meets the engineering standard (`~/Documents/engineering-standard/`): feature folders, the generated hey-api client, TanStack Query, strict lint with a ratchet.

## Non-goals

- No native mobile app. The alarm that gets through Do Not Disturb is a separate, later project (Pushover through the API).
- No backend changes beyond what a screen strictly needs. None are expected; every screen uses existing endpoints.
- No per-appliance load breakdown. The inverter reports only total load.
- No multi-user accounts or auth changes. The app keeps using its static API key from the build env.

## Anti-goals (failure even if it "works")

- **Never show green when the data is stale or the API is unreachable.** A calm screen during a real outage is the worst outcome.
- Never imply the alarm is armed when the browser has it suspended.
- An outage must not need any scrolling on a phone to see the state, the hours left and whether to shed load.
- Don't lose any capability the current app has. Every insight tab, setting, export and push-device control moves somewhere.

## Constraints

- **Browsers block sound until a user gesture**, unless the user allows sound for the site (Chrome via site engagement or settings, Safari "Auto-Play: Allow All", Firefox "Autoplay: Allow Audio and Video"). Auto-arm works within that; it cannot defeat it.
- Hosted on Netlify (`solar.adelowomi.com`) with auto-deploy from `main`. Client-side routes need an SPA fallback (`public/_redirects`: `/* /index.html 200`).
- The API (`sunhouse-api`, .NET on Azure) is consumed through `openapi/sunhouse-v1.json`. The document declares root-level `security: [{ ApiKey: [] }]` with an `X-Api-Key` header scheme.
- The SSE alert stream (`/api/events/stream`) needs a streaming `fetch` and stays hand-written. It is the one allowed exception to "no raw fetch", listed in the guard script's allow-list.
- The service worker (`public/sw.js`) and IndexedDB dedupe store keep working unchanged.
- The engineering standard applies throughout. Run only the affected tests per task, and the full suite once at the end.

## Approaches considered

- **A. Rebuild the screens in the current app (chosen).** Same React 19 + Vite, with styling moved from Tailwind to CSS modules (owner decision, per `web.md`). Rebuild the UI as Signal, Control room, History and Settings in feature folders. Move the alarm, push, SSE and dedupe code into the new structure without rewriting its logic. Both views read one shared state model, so they can't disagree.
- **B. Restyle in place.** Cheapest, but it keeps the three panels and the layer layout, and Control room would be bolted on. Rejected.
- **C. New framework (Next.js / Expo).** Redoes working code for no gain, since Pushover covers the phone alarm without a native app. Rejected.

**Within A (my call, owner approved A as presented, including this):** switch the API layer to `@hey-api/openapi-ts` with the TanStack Query plugin as the first step, replacing `openapi-fetch` and `usePolling`.

## The house state model (the heart of both views)

One pure function, `deriveHouseState(reading, forecast, configuration, now)`, returns a discriminated union. Both views and the page colour use it. It reuses `computeLoadRunway` / `findLoadSteps` from `src/features/load/`.

| State | When | Signal colour | Signal headline |
|---|---|---|---|
| `stale` | no successful reading, or reading `ageSeconds` > 180, or the API is failing | grey | "No live data", with time of last reading |
| `fault` | `faultId != 0` | red | "Inverter fault #N" |
| `grid_on` | grid on | green `#c8f2a0` | battery % |
| `battery_ok` | grid off, and solar is covering the load, or the load is within the sunrise budget | amber `#ffb000` | hours left |
| `battery_shed` | grid off and load over the sunrise budget, **or** grid off and SOC at or below the low-battery threshold | red `#ff5a3c` | hours left, plus a "Switch something off" panel |

Precedence: `stale` > `fault` > `battery_shed` > `battery_ok` > `grid_on`. The 180 s staleness limit is my call: the poller runs every ≥15 s and the UI every 30 s, so 180 s means several missed polls.

**Partial data (my call).** Only the current reading (`/api/v1/current`) decides `stale`; it is the source of truth for grid, SOC and load. The forecast and configuration only refine the battery states:
- **Grid off, forecast unavailable:** `battery_ok` with `budget: "unknown"`. The screen is still amber, never green, and the sentence says "Can't work out the sunrise budget right now". Hours left are computed from the battery's discharge and the configured capacity and cutoff. If configuration is unavailable too, the hours are omitted.
- **Low-battery threshold:** taken from configuration, falling back to the API default of 20% when configuration is unavailable. `battery_shed` can trigger on SOC even with no forecast.
- **Headline when hours left is null** (solar covering the load, or no discharge): the big number is battery %, with the sentence "Solar is covering the house".

## Screens

Routes: `/` (Now), `/history`, `/settings`. Router: React Router (library mode), my call. On phones, a bottom tab bar (Now, History, Settings). On laptops, links in the top bar, as in the desktop mockup.

### Top bar (both views, every route)

Brand, the **Signal / Control room** switch (Now route only), History, Settings, and the **alarm pill**:

- **Armed**: "Alarm armed on this computer" (pulsing dot).
- **Armed, stream reconnecting**: armed pill with "reconnecting".
- **Off, but armed earlier on this device**: red "Alarm off — click anywhere to re-arm". It must read as a warning, never as fine.
- **Never armed**: neutral "Enable alarm".

Push-unavailable degradation stays visible as today: "Push unavailable — you'll only be alerted while this tab is open".

### Now · Signal

As in the mockups. On a phone: a single column with state line, huge number, sentence, the action panel (only in `battery_shed`) or the "on track" line (`battery_ok`), the load meter with its white sunrise line, then a readings card. On a laptop: two columns, with the big number and action on the left and load meter, last-hour chart, switched-on list and readings on the right. In `grid_on`, the right column shows readings now, sun today and grid uptime this week.

### Now · Control room

As in the mockups. On a laptop: a status strip across the top, then three columns:
- **Left:** energy flow and secondary stats (heatsink, battery V).
- **Centre:** shed banner when needed, four key cells and the large load chart with the budget line.
- **Right:** alarm panel (what sounds, stream state, push device count) and the event log.

On a phone: the same blocks stacked in that order. The event log shows the alerts received since the page opened, from the SSE stream including replay. A server-side event history is not in scope.

### History

All current Insights tabs, as tabs or sections on one page: Consumption, Solar history (with the CSV export link), Savings, Outages (with heatmap), Battery health, Overnight forecast, Performance, PV strings, Records. Restyled in the Control room visual language: dark, mono labels. Same endpoints.

### Settings

One page, grouped:

- **This device** (stored locally): default view, alarm tone per event, volume, duration, test alarm, keep-screen-awake toggle, push devices (list and revoke), and the **"Make the alarm automatic"** guide with per-browser steps.
- **Home system** (server configuration): battery nominal kWh, inverter cutoff %, sundown and sunrise, installed kWp, sun hours, tariffs, PV string drift threshold.
- **Alerts** (server configuration): load-added threshold and toggle, low-battery threshold, high-temp threshold and toggle, long-outage minutes, email recipients, per-event email toggles, scheduled summaries, test email, webhook URL, secret and toggles.
- **Poller**: credentials and status, as today.

**Remove the local `batteryCapacityKwh` and `batteryCutoffSocPercent` settings (my call).** Every battery estimate reads the server configuration, so there is one source of truth. Stored values for these keys are ignored.

## Auto-arm

1. **On page load**, if this device has arming intent (`alarmArmIntent`), call `alarm.unlock()` immediately. This succeeds when the browser already allows sound for the site.
2. **If that fails**, listen once on `document` for `pointerdown` and `keydown` and arm on the first one. The alarm pill shows the red "click anywhere" state meanwhile. Remove the listeners once armed.
3. **Re-arm after interruption.** On `AudioContext` `statechange` to `suspended`/`interrupted`, and on `visibilitychange` to visible, try `resume()`. If that fails, fall back to step 2.
4. **Screen Wake Lock while armed** (the "This device" toggle, on by default on laptops and off on phones; my call). Request `navigator.wakeLock` while armed and visible, and re-request on `visibilitychange`. If it's unsupported or refused, carry on silently and note it in Settings.
5. **The "Make the alarm automatic" guide**: short, per-browser steps to allow sound for `solar.adelowomi.com`. Clicking any button counts as a gesture, so a live check would always pass. Instead the guide reports **what happened at the last page load (my call)**: "On the last load, the alarm armed by itself" or "…needed a click". It suggests reloading after changing the browser setting. On Firefox, `navigator.getAutoplayPolicy("audiocontext")` is also shown.

Arming still registers push, as today (`registerPush`). Presence reporting (`/api/events/presence`) and the 60 s re-assert are unchanged.

## Visual language

- **Signal:** Space Grotesk. State palettes as in the table above, with near-black ink of the same hue. White translucent cards (`rgba(255,255,255,.55)`). Huge numerals: about 104 px on phones, about 230 px on laptops.
- **Control room:** background `#07090c`, panels `#0d1117`, borders `#1d232c`. Labels in JetBrains Mono, uppercase and tracked. Readings in mono. Body text in Inter. Accents: green `#3ddc84`, amber `#ffb84d`, red `#ff6b57`, violet `#c7a6ff` for load.
- **Styling uses CSS modules (owner decision, 2026-12-13, per `web.md`).** Tailwind, PostCSS and Autoprefixer are removed at cutover. Each component has a `Component.module.css` beside it.
- Tokens are CSS custom properties, defined once in `src/shared/styles/tokens.css`. Signal's state palettes are set by a `data-house-state` attribute on the view root, which redefines the state tokens. Components don't hard-code hex values.
- Fraunces and the current slate gradient are retired.
- Charts stay on Recharts.

## Code structure (per the web standard)

```
src/app/            routes (one-line re-exports), router, providers (QueryClient)
src/features/now/          Signal + Control room views, deriveHouseState, view preference
src/features/load/         existing: runway, steps, sparkline (rehomed into the views)
src/features/alerts/       SSE stream, alarm engine, arming + auto-arm, presence, push, dedupe (moved, logic unchanged)
src/features/history/      the History page and its sections
src/features/settings/     the Settings page and its groups
src/shared/                ui primitives, format helpers, tokens, the API client wrapper
src/lib/api/               generated hey-api client (never hand-edited, lint-ignored)
```

Features don't import each other. Shared pieces move to `shared/`. Composition happens in `app/`.

## Data layer

- `@hey-api/openapi-ts` with the fetch client and the TanStack Query plugin, generated from `openapi/sunhouse-v1.json`. One wrapper in `shared/` sets the base URL, the `X-Api-Key` auth (through the client's auth hook, not a hand-set header) and the envelope unwrap (the existing `unwrap` semantics and `SunhouseApiError`).
- Verify that root-level `security` makes the generated operations send the key. If the generator only honours per-operation `security`, fix it in the API's Swagger setup (a small backend change) rather than hand-setting headers.
- Polling through `refetchInterval`: current reading 30 s, samples and forecast as today, configuration on demand. `refetchIntervalInBackground: false` keeps today's pause-when-hidden behaviour.
- The push and presence calls in `src/lib/push.ts`, `Dashboard.tsx` and `useAlertStream.ts` move to the generated client. Only the SSE stream stays raw.

## Tooling (per `tooling.md`)

Add, each in its own `chore(tooling)` commit before feature work:
- tsconfig `noUncheckedIndexedAccess` and `noImplicitOverride`;
- typescript-eslint `strict-type-checked` + `stylistic-type-checked`, `id-length`, boolean naming, the bare-boolean-argument rule, no barrels, `max-lines` 400;
- import boundaries;
- `@tanstack/eslint-plugin-query`;
- a `check:api-auth` guard script (no raw `fetch` outside the SSE allow-list, no hand-set auth header);
- `AGENTS.md`.

Ratchet existing violations with ESLint bulk suppressions. The 4 current lint errors join the ratchet.

## Rollout (my call)

Laptops keep the dashboard open to stay armed, so production must never run a half-built UI.
- Tooling and data-layer commits that don't change behaviour may merge to `main` early, but only once the current dashboard is verified to still work, arming and SSE included.
- All UI work happens on one feature branch, checked on Netlify branch deploy previews.
- That branch merges at cutover, when every screen, the alarm and push are done and checked. The old `Dashboard`, panels and `usePolling` are deleted in the same cutover.

## Testing

- Unit tests: `deriveHouseState` (every state and the precedence order), auto-arm sequencing (with a fake `AudioContext`), view preference persistence.
- Component tests by role or label: Signal in each state, Control room shed banner, the alarm pill states, a Settings save round-trip with a fake client.
- Existing tests (`events`, `sse`, `seen`, `seen-idb`, `load/*`, `useSettings`) keep passing after their move.

## Left to the builder

The exact breakpoints, spacing and copy beyond what's written here; the animations; how History sections are laid out (tabs or a long page); the commit order within phases; how the token files are split.
