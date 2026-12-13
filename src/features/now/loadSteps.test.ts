import { describe, expect, it } from "vitest";
import type { SamplePointDto } from "../../lib/api/types.gen";
import { findLoadSteps } from "./loadSteps";

function sample(
  takenAt: string,
  totalActivePowerKw: number,
  { isGridOn }: { isGridOn: boolean } = { isGridOn: false },
): SamplePointDto {
  return {
    takenAt,
    totalActivePowerKw,
    gridOn: isGridOn,
    generationPowerKw: 0,
    batterySoc: 60,
    batteryPowerKw: -totalActivePowerKw,
    acInputPowerKw: 0,
  };
}

describe("findLoadSteps", () => {
  it("lists off-grid step-ups of at least the threshold, newest first", () => {
    const steps = findLoadSteps(
      [
        sample("2026-12-13T20:00:00Z", 0.4),
        sample("2026-12-13T20:01:00Z", 0.7), // exactly the threshold
        sample("2026-12-13T20:02:00Z", 0.85), // fridge-sized bump
        sample("2026-12-13T20:03:00Z", 2.05), // AC on
      ],
      0.3,
    );

    expect(steps.map((step) => step.toKw)).toEqual([2.05, 0.7]);
  });

  it("ignores jumps that touch an on-grid sample", () => {
    const steps = findLoadSteps(
      [
        sample("2026-12-13T20:00:00Z", 0.4, { isGridOn: true }),
        sample("2026-12-13T20:01:00Z", 2),
      ],
      0.3,
    );

    expect(steps).toEqual([]);
  });
});
