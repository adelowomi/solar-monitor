import { describe, expect, it } from "vitest";
import { computeLoadRunway } from "./loadRunway";

const AS_OF = "2026-12-13T20:30:00Z";

describe("computeLoadRunway", () => {
  it("splits the available battery evenly over the hours left until sunrise", () => {
    const runway = computeLoadRunway({
      forecast: { availableBatteryKwh: 8, hoursTillSunrise: 10, asOfUtc: AS_OF },
      batteryPowerKw: -0.5,
      loadKw: 0.5,
      solarKw: 0,
    });

    expect(runway.hoursLeft).toBe(16);
    expect(runway.budget).toMatchObject({
      kind: "within",
      budgetKw: 0.8,
      // Sunrise is fixed by when the forecast was made, so it never drifts with the clock.
      sunriseAt: new Date("2026-12-14T06:30:00Z"),
    });
    if (runway.budget.kind !== "within") throw new Error("expected a within budget");
    expect(runway.budget.headroomKw).toBeCloseTo(0.3);
  });

  it("says how much to shed when the house draws more than the budget", () => {
    const runway = computeLoadRunway({
      forecast: { availableBatteryKwh: 8, hoursTillSunrise: 10, asOfUtc: AS_OF },
      batteryPowerKw: -2,
      loadKw: 2,
      solarKw: 0,
    });

    expect(runway.hoursLeft).toBe(4);
    if (runway.budget.kind !== "over") throw new Error("expected an over budget");
    expect(runway.budget.shedKw).toBeCloseTo(1.2);
  });

  it("gives no budget while solar is producing", () => {
    const runway = computeLoadRunway({
      forecast: { availableBatteryKwh: 8, hoursTillSunrise: 20, asOfUtc: AS_OF },
      batteryPowerKw: 0.4,
      loadKw: 0.6,
      solarKw: 1,
    });

    expect(runway).toEqual({ hoursLeft: null, budget: { kind: "solar_helping" } });
  });
});
