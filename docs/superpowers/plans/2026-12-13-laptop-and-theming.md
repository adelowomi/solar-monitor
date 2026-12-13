# Laptop Layout and View-wide Theming Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Every page follows the chosen view's style, the laptop layouts fill the window, the Control room flow shows real direction, and History's source split is computed by the API.

**Architecture:** API: extend `Sunhouse.Application/Energy/DailyEnergy` with a load-by-source split, persisted in `DailyStat`. Web: `src/app` sets `data-theme` and `data-house-state` on the shell. Semantic `--page-*` tokens drive the History, Settings and shell CSS modules. The Now views get laptop layouts.

**Tech Stack:** .NET 10 / EF Core (MySQL) in `~/Documents/sunhouse-api`; React 19 / Vite / CSS modules in `~/Documents/sunhouse/sunhouse`.

**Spec:** `docs/superpowers/specs/2026-12-13-laptop-and-theming-design.md`, with the mockup `docs/superpowers/specs/assets/2026-12-13-laptop-v2-mockup.html`.

## Global Constraints
- Engineering standard: `~/Documents/engineering-standard/core.md`, `web.md`, `api.md`, `dotnet.md`. Names ≥3 chars, booleans as questions, no flag arguments, named constants, no empty catch.
- Web: CSS modules only, colours only through tokens in `src/shared/styles/tokens.css`. Features never import each other; `src/app` composes them.
- Signal palette: green `#c8f2a0`, amber `#ffb000`, red `#ff5a3c`, grey `#c9cdd2`, cards `rgba(255,255,255,.5)`, Space Grotesk.
- Control palette: bg `#07090c`, panel `#0d1117`, border `#1d232c`, JetBrains Mono labels.
- Layout targets: phones from 360 px (unchanged behaviour), laptops at the 1280 × 800 reference, filling the viewport height.
- Low-battery shed behaviour is unchanged.
- API migrations are additive, with defaults matching the entity. Run only the affected tests per task, and the full suites in Task 6.

## Review Focus
1. Switching the view on Now must re-theme History and Settings immediately and on reload (per device). Test in Task 2.
2. Signal pages during `stale` must be grey, never green, on every page. Test in Task 2.
3. A source split must never exceed the load or go negative, including grid charging the battery while solar is zero. Tests in Task 1.
4. The flow derivation must never show a path for a direction that isn't happening, such as discharge while charging, or grid while grid is off. Tests in Task 5.
5. Phone layouts at 360 px keep working: Settings stays one column and the outage stays above the fold. Task 4 and Task 5 tests assert the narrow layout class or structure.

---

### Task 1: API load-by-source split
**Files (sunhouse-api, branch `feat/load-by-source`):**
- Modify: `Sunhouse.Application/Energy/EnergyDelta.cs`, `DailyEnergy.cs`; `Sunhouse.Domain/Entities/DailyStat.cs`; `Sunhouse.Infrastructure/Workers/SiseliPollerWorker.cs`; `Sunhouse.Application/Services/Readings/ReadingsService.cs` (recompute); `Sunhouse.Application/Services/Analytics/AnalyticsService.cs` (consumption)
- Create: migration `LoadBySource`
- Test: `Sunhouse.Tests/DailyEnergyTests.cs`

**Interfaces:**
- Produces: `EnergyDelta` gains `LoadFromSolarKwh`, `LoadFromBatteryKwh`, `LoadFromGridKwh`. `DailyStat` gains the same three `double` columns (default 0).
- The split per interval uses the interval's averaged kWh:
  - `fromSolar = min(load, solar)`;
  - `fromBattery = min(load − fromSolar, batteryDischarge)`;
  - `fromGrid = load − fromSolar − fromBattery` (never negative).
- Consumption analytics (`today` and `days`) read the new columns for `fromSolarKwh`, `fromBatteryKwh` and `fromGridKwh`, replacing the old "remainder is solar" formula.

- [ ] Step 1: write the failing tests:
  - `Splits_load_solar_first_then_battery_then_grid`: load 2, solar 1.2, battery −0.5, grid 0.6, over 1 h gives 1.2 / 0.5 / 0.3.
  - `Grid_charging_the_battery_at_night_counts_only_the_load_share`: load 0.4, solar 0, battery +1.0, grid 1.4 gives 0 / 0 / 0.4.
  - `Solar_surplus_never_exceeds_the_load`: load 0.5, solar 3 gives 0.5 / 0 / 0.
  - `Sums_by_day_include_the_split`: the `SumByLocalDate` totals carry the split.
- [ ] Step 2: run `dotnet test Sunhouse.Tests --filter FullyQualifiedName~DailyEnergyTests` and expect FAIL.
- [ ] Step 3: implement the split, the columns, the migration (defaults 0), the poller accumulation, the recompute and the analytics.
- [ ] Step 4: run the class, then `dotnet test Sunhouse.Tests`; expect PASS. Export the OpenAPI document as in earlier tasks (local run with an unreachable DB, curl `/swagger/v1/swagger.json`) to `<workspace>/task-1-swagger.json`.
- [ ] Step 5: commit `feat(energy): split house load by source minute by minute`. Don't merge or push; the controller deploys, migrates and backfills.

### Task 2: Theme plumbing and the full-height shell
**Files:** `src/shared/styles/tokens.css`, `src/app/AppShell.tsx` and its `.module.css`, `src/app/TopBar.module.css`, `src/app/TabBar.module.css`, `src/app/AppShell.test.tsx`.

**Interfaces:**
- The shell root renders `data-theme={settings.defaultView}` and `data-house-state={state.kind}`. `state` comes from `useHouseData()`, which `AppShell` calls (app may import features) and passes to `NowPage` as a prop so the queries aren't duplicated.
- Tokens, defined for `[data-theme="control"]` and for each `[data-theme="signal"][data-house-state=…]`:
  - `--page-bg`, `--page-ink`, `--page-muted`, `--page-card`, `--page-card-border`, `--page-accent`, `--page-accent-ink`;
  - `--page-font-heading`, `--page-font-label`, `--page-label-transform`, `--page-label-spacing`;
  - `--page-input-bg`, `--page-input-border`;
  - `--page-chart-solar`, `--page-chart-battery`, `--page-chart-grid`, `--page-chart-line`.
- Signal maps: `grid_on` to green, `battery_ok` to amber, `battery_shed` and `fault` to red, `stale` to grey.
- The shell's `min-height` is `100dvh`, and the main area flexes to fill it. The top bar and tab bar use only `--page-*`. On Signal they are transparent over the state colour, with a dark pill; on Control room they are dark with a bottom border.
- [ ] Tests:
  - `shell follows the chosen view`: with `defaultView` "control", the root has `data-theme="control"`; switching the radio to Signal changes it.
  - `stale shell is grey on Signal`: a stale `useHouseData` mock gives `data-house-state="stale"`.
  - `history inherits the theme`: at `/history` with `defaultView` "signal", the root has `data-theme="signal"`.
- [ ] Commit `feat(shell): view-wide theme tokens and a full-height shell`.

### Task 3: History in both themes
**Files:** the CSS modules under `src/features/history/**` and `chartStyle.ts`; tests as needed.
- Replace every `--control-*` and `--font-*` use in History with the `--page-*` tokens, so History matches the mockup in both themes:
  - Signal: rounded translucent cards, large Space Grotesk figures, pill tabs (the active one dark).
  - Control: the current dark look.
- Chart colours come from `--page-chart-*`.
- The Consumption "Today by source" panel keeps the API's figures and adds the line "Split minute by minute: solar first, then battery, then grid."
- [ ] Test: in `HistoryPage.test.tsx`, the copy line is present. Add a grep check in the test or lint that no History CSS module references `--control-`.
- [ ] Commit `feat(history): follow the chosen view's style`.

### Task 4: Settings in both themes and the laptop layout
**Files:** the CSS modules under `src/features/settings/**`, and `SettingsPage.tsx` for the nav.
- Replace `--control-*` with `--page-*`.
- At ≥1024 px: a sticky section nav on the left ("This device, Home system, Alerts, Email, Webhook, Poller", as anchor links to section ids) and the groups in a two-column grid.
- Below 1024 px: one column, with the nav hidden.
- [ ] Tests: the nav links exist with the right `href="#…"` targets, and every section has its id. A test asserts the layout container has the class used by the ≥1024 px media rule.
- [ ] Commit `feat(settings): follow the chosen view, laptop section nav and two columns`.

### Task 5: Now on a laptop and the directional flow
**Files:**
- `src/features/now/signal/SignalView.tsx` and its `.module.css`, plus a new `signal/TodayRow.tsx` (+ css);
- `src/features/now/control/ControlRoomView.module.css`, `control/EnergyFlow.tsx` and its css, plus a new `control/flows.ts` and `flows.test.ts`;
- `src/features/now/useHouseData.ts`, for today's grid hours from the existing days query.

**Interfaces:**
- `deriveFlows(reading: HouseReading): EnergyFlowPath[]`, where `EnergyFlowPath = { from: "solar" | "grid" | "battery"; to: "house" | "battery"; kw: number }`. Rules: solar serves the house first, then the battery; the battery discharges to the house; grid covers the rest of the house and any battery charge solar doesn't cover. Paths under 0.05 kW are omitted.
- `TodayRow`:
  - `grid_on` and `battery_ok` show sun today, used today and grid hours today;
  - `battery_shed` shows battery %, usable kWh and used today;
  - stale and fault don't render it.
- Signal at ≥1024 px: the numeral uses `clamp(6.5rem, 18vw, 15.5rem)`, and the colour fills the height. Phones keep the current order: shed panel under the sentence, above the fold.
- Control room at ≥1024 px: the grid fills the height (`grid-template-rows: auto 1fr`), and the flow SVG follows the mockup: nodes solar top, grid left, house right, battery bottom, curved arrowed paths with moving dashes (reduced-motion respected), kW labels near the arrowheads, idle paths dim.
- [ ] Tests in `flows.test.ts`:
  - solar 2.4, load 0.9, battery +1.1, grid on with 0.3 kW in gives exactly two paths: solar→house 0.9 and solar→battery 1.1. Solar's 0.4 kW excess over load + charge is not drawn, and grid draws no path because neither the house nor the battery needs it;
  - night outage: battery −1.6, load 1.6, solar 0, grid off gives only battery→house 1.6;
  - grid charging at night: solar 0, load 0.4, battery +1.0, grid in 1.4 gives grid→house 0.4 and grid→battery 1.0, with no battery→house.

  A `SignalView` test checks that `TodayRow` shows the right labels per state.
- [ ] Commit `feat(now): laptop layouts and a directional energy flow`.

### Task 6: Integration (controller)
- Deploy and migrate the API (the SQL script route), backfill with recompute, refresh the web OpenAPI snapshot, run all web checks, take a laptop preview screenshot of every page in both themes, merge and deploy.
