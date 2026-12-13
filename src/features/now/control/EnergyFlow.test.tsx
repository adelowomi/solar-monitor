import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { HouseReading } from "../houseState";
import { EnergyFlow } from "./EnergyFlow";

const READING: HouseReading = {
  socPercent: 42,
  loadKw: 1.6,
  solarKw: 0,
  batteryPowerKw: -1.6,
  gridVoltage: 0,
  loadPercentage: 50,
  heatSinkC: 46,
  batteryVoltage: 51.8,
  todaySolarKwh: 9.8,
  takenAt: new Date("2026-12-13T21:10:00"),
};

describe("EnergyFlow", () => {
  it("draws only the battery to house path in an outage, with its amount", () => {
    const { container } = render(<EnergyFlow reading={READING} mode="battery" />);
    const livePaths = container.querySelectorAll("path[data-flow]");
    expect(livePaths).toHaveLength(1);
    expect(livePaths[0]).toHaveAttribute("data-flow", "battery-house");
    expect(livePaths[0]).toHaveAttribute("marker-end", "url(#arrow-battery)");
    expect(screen.getByText("1.6 kW")).toBeInTheDocument();
  });

  it("never draws grid paths while running on battery, even if a voltage lingers", () => {
    const { container } = render(
      <EnergyFlow reading={{ ...READING, gridVoltage: 230, solarKw: 0.2 }} mode="battery" />,
    );
    expect(container.querySelector('path[data-flow^="grid"]')).toBeNull();
  });

  it("draws the grid feeding the house and the battery on grid power", () => {
    const { container } = render(
      <EnergyFlow
        reading={{ ...READING, gridVoltage: 228, loadKw: 0.4, batteryPowerKw: 1.0 }}
        mode="grid"
      />,
    );
    const flows = Array.from(container.querySelectorAll("path[data-flow]")).map((path) =>
      path.getAttribute("data-flow"),
    );
    expect(flows).toEqual(["grid-house", "grid-battery"]);
  });
});
