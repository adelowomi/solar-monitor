import { cleanup, render } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import type * as RechartsModule from "recharts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AlarmSummary } from "../../shared/alertEvent";
import type { HouseReading } from "./houseState";
import { NowPage } from "./NowPage";
import type { HouseData } from "./useHouseData";

const CHART_WIDTH = 400;
const CHART_HEIGHT = 100;

// jsdom has no layout, so the real container measures zero and warns.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof RechartsModule>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) => (
      <div>{cloneElement(children, { width: CHART_WIDTH, height: CHART_HEIGHT })}</div>
    ),
  };
});

const READING: HouseReading = {
  socPercent: 80,
  loadKw: 1.2,
  solarKw: 2.4,
  batteryPowerKw: 0.6,
  gridVoltage: 230,
  loadPercentage: 30,
  heatSinkC: 40,
  batteryVoltage: 52.4,
  todaySolarKwh: 6.1,
  takenAt: new Date("2026-12-13T12:00:00"),
};

const HOUSE_DATA: HouseData = {
  state: { kind: "grid_on", reading: READING },
  samples: [],
  loadSteps: [],
  forecast: null,
  todaySolar: [],
  weekGridUptimePercent: null,
};

vi.mock("./useHouseData", () => ({ useHouseData: () => HOUSE_DATA }));

const ALARM_SUMMARY: AlarmSummary = {
  status: "armed",
  isStreamConnected: true,
  soundingEvents: ["grid_lost"],
  pushDeviceCount: 1,
};

function renderPage() {
  return render(<NowPage recentEvents={[]} alarmSummary={ALARM_SUMMARY} />);
}

describe("NowPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(cleanup);

  it("opens on Signal by default", () => {
    const { container } = renderPage();
    expect(container.querySelector('[data-view="signal"]')).not.toBeNull();
  });

  it("shows the Control room when the device remembers it", () => {
    localStorage.setItem("sunhouse_settings", JSON.stringify({ defaultView: "control" }));
    const { container } = renderPage();
    expect(container.querySelector('[data-view="control"]')).not.toBeNull();
  });
});
