import { describe, expect, it } from "vitest";
import { computeLoadRunway } from "./loadRunway";

const NIGHT = new Date("2026-12-13T21:00:00Z");

describe("computeLoadRunway", () => {
  it("splits the available battery evenly over the hours left until sunrise", () => {
    const runway = computeLoadRunway(
      {
        forecast: { availableBatteryKwh: 8, hoursTillSunrise: 10 },
        batteryPowerKw: -0.5,
        loadKw: 0.5,
        solarKw: 0,
      },
      NIGHT,
    );

    expect(runway.hoursLeft).toBe(16);
    expect(runway.budget).toMatchObject({
      kind: "within",
      budgetKw: 0.8,
      sunriseAt: new Date("2026-12-14T07:00:00Z"),
    });
    expect(runway.budget.kind === "within" ? runway.budget.headroomKw : Number.NaN).toBeCloseTo(0.3);
  });

  it("says how much to shed when the house draws more than the budget", () => {
    const runway = computeLoadRunway(
      {
        forecast: { availableBatteryKwh: 8, hoursTillSunrise: 10 },
        batteryPowerKw: -2,
        loadKw: 2,
        solarKw: 0,
      },
      NIGHT,
    );

    expect(runway.hoursLeft).toBe(4);
    expect(runway.budget.kind).toBe("over");
    expect(runway.budget.kind === "over" ? runway.budget.shedKw : Number.NaN).toBeCloseTo(1.2);
  });

  it("gives no budget while solar is producing", () => {
    const runway = computeLoadRunway(
      {
        forecast: { availableBatteryKwh: 8, hoursTillSunrise: 20 },
        batteryPowerKw: 0.4,
        loadKw: 0.6,
        solarKw: 1,
      },
      NIGHT,
    );

    expect(runway).toEqual({ hoursLeft: null, budget: { kind: "solar_helping" } });
  });
});
