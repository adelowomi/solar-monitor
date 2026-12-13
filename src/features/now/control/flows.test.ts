import { describe, expect, it } from "vitest";
import type { HouseReading } from "../houseState";
import { deriveFlows } from "./flows";

const GRID_ON_VOLTS = 228;

const BASE: HouseReading = {
  socPercent: 60,
  loadKw: 0,
  solarKw: 0,
  batteryPowerKw: 0,
  gridVoltage: 0,
  loadPercentage: 10,
  heatSinkC: 40,
  batteryVoltage: 52,
  todaySolarKwh: 0,
  takenAt: new Date("2026-12-13T12:00:00"),
};

describe("deriveFlows", () => {
  it("serves the house from solar first, then charges the battery, and leaves the grid and the excess undrawn", () => {
    const flows = deriveFlows({
      ...BASE,
      solarKw: 2.4,
      loadKw: 0.9,
      batteryPowerKw: 1.1,
      gridVoltage: GRID_ON_VOLTS,
    });
    expect(flows).toEqual([
      { from: "solar", to: "house", kw: 0.9 },
      { from: "solar", to: "battery", kw: 1.1 },
    ]);
  });

  it("shows only the battery feeding the house during a night outage", () => {
    const flows = deriveFlows({ ...BASE, solarKw: 0, loadKw: 1.6, batteryPowerKw: -1.6 });
    expect(flows).toEqual([{ from: "battery", to: "house", kw: 1.6 }]);
  });

  it("draws the grid feeding both the house and the battery when charging at night", () => {
    const flows = deriveFlows({
      ...BASE,
      solarKw: 0,
      loadKw: 0.4,
      batteryPowerKw: 1.0,
      gridVoltage: GRID_ON_VOLTS,
    });
    expect(flows).toEqual([
      { from: "grid", to: "house", kw: 0.4 },
      { from: "grid", to: "battery", kw: 1.0 },
    ]);
  });

  it("never draws the grid while it is off, even if the house is short", () => {
    const flows = deriveFlows({ ...BASE, solarKw: 0.2, loadKw: 1.0, batteryPowerKw: 0 });
    expect(flows).toEqual([{ from: "solar", to: "house", kw: 0.2 }]);
  });

  it("omits paths under 0.05 kW", () => {
    expect(deriveFlows({ ...BASE, solarKw: 0.04, loadKw: 0.04 })).toEqual([]);
  });
});
