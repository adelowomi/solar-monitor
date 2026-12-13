import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ConfigurationDto, OvernightForecastDto, SamplePointDto } from "../../../api/sunhouse";
import type { BatteryLoadClient } from "../useBatteryLoad";
import { BatteryLoadCard } from "./BatteryLoadCard";

function offGridSample(takenAt: string, totalActivePowerKw: number): SamplePointDto {
  return {
    takenAt,
    totalActivePowerKw,
    gridOn: false,
    generationPowerKw: 0,
    batterySoc: 50,
    batteryPowerKw: -totalActivePowerKw,
    acInputPowerKw: 0,
  };
}

function fakeClient(): BatteryLoadClient {
  return {
    listSamples: vi.fn().mockResolvedValue([
      offGridSample("2026-12-13T20:00:00Z", 0.4),
      offGridSample("2026-12-13T20:01:00Z", 2),
    ]),
    forecastOvernight: vi
      .fn()
      .mockResolvedValue({ availableBatteryKwh: 8, hoursTillSunrise: 10 } as OvernightForecastDto),
    getConfiguration: vi.fn().mockResolvedValue({ loadAddedThresholdKw: 0.3 } as ConfigurationDto),
  };
}

describe("BatteryLoadCard", () => {
  it("tells the household how much to shed and lists what was switched on", async () => {
    render(
      <BatteryLoadCard client={fakeClient()} loadKw={2} solarKw={0} batteryPowerKw={-2} loadPercentage={40} />,
    );

    expect(await screen.findByText(/Shed 1\.20 kW to reach sunrise/)).toBeInTheDocument();
    expect(screen.getByText("~4.0 h left at this rate")).toBeInTheDocument();
    const increases = await screen.findByRole("list", { name: "Recent load increases" });
    expect(increases).toHaveTextContent("+1.60 kW (to 2.00 kW)");
  });
});
