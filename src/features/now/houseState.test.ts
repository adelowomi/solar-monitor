import { describe, expect, it } from "vitest";
import type { CurrentReadingDto } from "../../lib/api/types.gen";
import { deriveHouseState, gridUptimePercent, type HouseInputs } from "./houseState";

const NOW = new Date("2026-12-13T21:00:00Z");

const FORECAST = { availableBatteryKwh: 10.24, hoursTillSunrise: 9.33, asOfUtc: NOW.toISOString() };
const CONFIGURATION = {
  lowBatterySocThreshold: 20,
  batteryNominalKwh: 32,
  batteryCutoffSocPercent: 10,
  loadAddedThresholdKw: 0.3,
};

const BASE_READING: CurrentReadingDto = {
  takenAt: NOW.toISOString(),
  ageSeconds: 5,
  generationPowerKw: 0,
  pv1PowerKw: 0,
  pv2PowerKw: 0,
  pvGeneratedEnergyOfDayKwh: 3.5,
  batterySoc: 42,
  batteryPowerKw: -1.6,
  batteryVoltage: 52.1,
  batteryDischargeOfDayKwh: 0,
  batteryChargingOfDayKwh: 0,
  acInputVoltage: 0,
  acInputFrequency: 0,
  acInputPowerKw: 0,
  gridOn: false,
  consumedEnergyFromGridOfDayKwh: 0,
  totalActivePowerKw: 1.6,
  loadPercentage: 20,
  loadConsumedEnergyOfDayKwh: 0,
  maxHeatSinkTempC: 40,
  faultId: 0,
};

function readingWith(overrides: Partial<CurrentReadingDto>): CurrentReadingDto {
  return { ...BASE_READING, ...overrides };
}

function inputsWith(overrides: Partial<HouseInputs> = {}): HouseInputs {
  return {
    reading: BASE_READING,
    readingFetchedAt: NOW,
    isReadingFailing: false,
    forecast: FORECAST,
    configuration: CONFIGURATION,
    ...overrides,
  };
}

describe("deriveHouseState", () => {
  it("stale when no reading", () => {
    const state = deriveHouseState(inputsWith({ reading: null, readingFetchedAt: null }), NOW);
    expect(state).toEqual({ kind: "stale", lastReadingAt: null });
  });

  it("stale when the reading is old", () => {
    const state = deriveHouseState(
      inputsWith({
        reading: readingWith({ ageSeconds: 170 }),
        readingFetchedAt: new Date(NOW.getTime() - 20_000),
      }),
      NOW,
    );
    expect(state.kind).toBe("stale");
  });

  it("stale when the fetch landed after now and the reading is already old", () => {
    const state = deriveHouseState(
      inputsWith({
        reading: readingWith({ ageSeconds: 185 }),
        readingFetchedAt: new Date(NOW.getTime() + 10_000),
      }),
      NOW,
    );
    expect(state.kind).toBe("stale");
  });

  it("stale beats everything", () => {
    const state = deriveHouseState(
      inputsWith({ reading: readingWith({ faultId: 7 }), isReadingFailing: true }),
      NOW,
    );
    expect(state.kind).toBe("stale");
  });

  it("fault beats battery states", () => {
    const state = deriveHouseState(inputsWith({ reading: readingWith({ faultId: 7 }) }), NOW);
    expect(state).toMatchObject({ kind: "fault", faultId: 7 });
  });

  it("grid on", () => {
    const state = deriveHouseState(inputsWith({ reading: readingWith({ gridOn: true }) }), NOW);
    expect(state.kind).toBe("grid_on");
  });

  it("over budget sheds", () => {
    const state = deriveHouseState(inputsWith(), NOW);
    expect(state).toMatchObject({ kind: "battery_shed", reason: "over_budget" });
    if (state.kind !== "battery_shed") throw new Error("expected battery_shed");
    expect(state.hoursLeft).toBeCloseTo(6.4, 1);
  });

  it("within budget is ok", () => {
    const state = deriveHouseState(
      inputsWith({ reading: readingWith({ totalActivePowerKw: 0.8, batteryPowerKw: -0.8 }) }),
      NOW,
    );
    expect(state.kind).toBe("battery_ok");
  });

  it("solar covering is ok with no hours", () => {
    const state = deriveHouseState(
      inputsWith({ reading: readingWith({ generationPowerKw: 1.2, batteryPowerKw: 0.1 }) }),
      NOW,
    );
    expect(state).toMatchObject({ kind: "battery_ok", hoursLeft: null });
    if (state.kind !== "battery_ok") throw new Error("expected battery_ok");
    expect(state.budget.kind).toBe("solar_helping");
  });

  it("low battery sheds even within budget", () => {
    const state = deriveHouseState(
      inputsWith({
        reading: readingWith({ batterySoc: 19, totalActivePowerKw: 0.3, batteryPowerKw: -0.3 }),
      }),
      NOW,
    );
    expect(state).toMatchObject({ kind: "battery_shed", reason: "low_battery" });
  });

  it("sheds at exactly the low battery threshold", () => {
    const state = deriveHouseState(
      inputsWith({
        reading: readingWith({ batterySoc: 20, totalActivePowerKw: 0.3, batteryPowerKw: -0.3 }),
      }),
      NOW,
    );
    expect(state).toMatchObject({ kind: "battery_shed", reason: "low_battery" });
  });

  it("is ok when the load exactly equals the budget", () => {
    const budgetKw = FORECAST.availableBatteryKwh / FORECAST.hoursTillSunrise;
    const state = deriveHouseState(
      inputsWith({ reading: readingWith({ totalActivePowerKw: budgetKw, batteryPowerKw: -budgetKw }) }),
      NOW,
    );
    expect(state.kind).toBe("battery_ok");
  });

  it("treats a forecast older than ten minutes as unknown", () => {
    const elevenMinutesAgo = new Date(NOW.getTime() - 11 * 60_000).toISOString();
    const state = deriveHouseState(
      inputsWith({ forecast: { ...FORECAST, asOfUtc: elevenMinutesAgo } }),
      NOW,
    );
    if (state.kind !== "battery_ok") throw new Error(`expected battery_ok, got ${state.kind}`);
    expect(state.budget).toEqual({ kind: "unknown" });
  });

  it("no forecast stays amber with config runway", () => {
    const state = deriveHouseState(
      inputsWith({
        forecast: null,
        reading: readingWith({ totalActivePowerKw: 0.8, batteryPowerKw: -0.8 }),
      }),
      NOW,
    );
    expect(state.kind).toBe("battery_ok");
    if (state.kind !== "battery_ok") throw new Error("expected battery_ok");
    expect(state.budget.kind).toBe("unknown");
    expect(state.hoursLeft).toBeCloseTo(12.8, 1);
  });

  it("no forecast and no config", () => {
    const state = deriveHouseState(
      inputsWith({ forecast: null, configuration: null, reading: readingWith({ batterySoc: 50 }) }),
      NOW,
    );
    expect(state).toMatchObject({ kind: "battery_ok", hoursLeft: null });
    if (state.kind !== "battery_ok") throw new Error("expected battery_ok");
    expect(state.budget.kind).toBe("unknown");
  });

  it("no config falls back to 20%", () => {
    const state = deriveHouseState(
      inputsWith({ forecast: null, configuration: null, reading: readingWith({ batterySoc: 18 }) }),
      NOW,
    );
    expect(state).toMatchObject({ kind: "battery_shed", reason: "low_battery" });
  });
});

describe("gridUptimePercent", () => {
  it("is the share of grid-on hours across the days", () => {
    const days = [
      { gridOnHours: 18, gridOffHours: 6 },
      { gridOnHours: 12, gridOffHours: 12 },
    ];
    expect(gridUptimePercent(days)).toBe(62.5);
  });

  it("is null with no days", () => {
    expect(gridUptimePercent([])).toBeNull();
  });
});
