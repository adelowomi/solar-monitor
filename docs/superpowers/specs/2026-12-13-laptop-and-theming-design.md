# Laptop layout, view-wide theming and directional flow: design

Date: 2026-12-13 · Status: approved by owner ("much better, build it") on the mockup
Mockup: [`assets/2026-12-13-laptop-v2-mockup.html`](assets/2026-12-13-laptop-v2-mockup.html). Open it in a browser and use its View / Page / House switches. It is the visual reference.

## Intent
The live redesign works on phones but is weak on laptops, which are left open to keep the alarm armed.
- The state colour stops halfway down the window.
- The left column of Signal is sparse.
- History and Settings ignore the view the owner picked.
- The Control room flow diagram points every line at a central dot instead of showing which way energy moves.

## Decisions (owner)
- **Every page takes the current view's style.** On Signal, History and Settings are coloured. On Control room, they are dark.
- On Signal, the page colour is the house's state colour (green, amber, red or grey) on every page, so an outage is visible anywhere.
- **The low-battery red screen is unchanged.** It still fires at or below the threshold even while solar charges the battery.
- History's "Today by source" uses a real per-minute split: solar serves the house first, then battery, then grid. The API computes it.

## What changes
1. **API: load by source.** Each interval's house load is split solar-first, then battery, then grid:
   - `fromSolar = min(load, solar)`;
   - `fromBattery = min(load − fromSolar, batteryDischarge)`;
   - `fromGrid = the rest`.

   It is stored per day (three new `DailyStat` columns), used by the consumption analytics, and rebuilt by `POST /api/v1/days/recompute-energy`.
2. **Theme plumbing.** The app shell carries `data-theme="signal|control"` (from the device's view) and `data-house-state`.
   - Semantic page tokens (`--page-*`) are defined per theme in `tokens.css`, with Signal's tinted by house state.
   - History, Settings, the top bar and the tab bar use only `--page-*`.
   - The shell fills the viewport height.
3. **Signal on a laptop.**
   - The colour fills the window, and the numeral is larger (up to about 250 px at 1280 px wide).
   - A "today" row under the sentence shows sun today, used today and grid hours today. During an outage it shows battery %, usable kWh and used today.
4. **Control room on a laptop.**
   - The panels stretch to fill the height.
   - The energy flow draws curved arrows from source to destination, with moving dashes and the kW on each live path. The paths are solar → house, solar → battery, grid → house, grid → battery and battery → house.
   - Per-path amounts come from a pure `deriveFlows(reading)`.
5. **Settings on a laptop** (≥1024 px) gets a sticky section list on the left and groups in two columns. On phones it stays one column.

## Non-goals
No change to the alert logic, to auto-arm, or to the phone layouts beyond inheriting the tokens.

## Constraints
The engineering standard, CSS modules with tokens only, and features never importing each other (the shell composes them). Affected tests per task, and the full suite at the end.
