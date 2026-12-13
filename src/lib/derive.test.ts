import { describe, expect, it } from "vitest";
import type { CurrentReadingDto } from "../api/sunhouse";
import { DEFAULT_SETTINGS } from "../api/types";
import { deriveStateFromReading } from "./derive";

describe("deriveStateFromReading", () => {
  it("counts battery hours only down to the inverter cutoff", () => {
    const reading = { batterySoc: 50, batteryPowerKw: -2, gridOn: false } as CurrentReadingDto;
    const settings = { ...DEFAULT_SETTINGS, batteryCapacityKwh: 10, batteryCutoffSocPercent: 10 };

    // 40% of 10 kWh usable at 2 kW.
    expect(deriveStateFromReading(reading, settings).batteryHoursLeft).toBe(2);
  });
});
