import { render, screen } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import type * as RechartsModule from "recharts";
import { describe, expect, it, vi } from "vitest";
import type { SamplePointDto } from "../../../lib/api/types.gen";
import type { AlarmSummary, AlertEvent } from "../../../shared/alertEvent";
import type { HouseReading, HouseState } from "../houseState";
import { ControlRoomView } from "./ControlRoomView";

const CHART_WIDTH = 400;
const CHART_HEIGHT = 100;

// jsdom has no layout, so the real container measures zero and warns.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof RechartsModule>();
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
    }: {
      children: ReactElement<{ width?: number; height?: number }>;
    }) => <div>{cloneElement(children, { width: CHART_WIDTH, height: CHART_HEIGHT })}</div>,
  };
});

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

const SHED_STATE: HouseState = {
  kind: "battery_shed",
  reading: READING,
  hoursLeft: 6.4,
  budget: { kind: "over", budgetKw: 1.1, shedKw: 0.5, sunriseAt: new Date("2026-12-14T06:30:00") },
  reason: "over_budget",
};

const GRID_STATE: HouseState = {
  kind: "grid_on",
  reading: { ...READING, solarKw: 2.4, batteryPowerKw: 1.1, gridVoltage: 228, loadKw: 0.9 },
};

const ALARM: AlarmSummary = {
  status: "armed",
  isStreamConnected: true,
  soundingEvents: ["grid_lost", "low_battery"],
  pushDeviceCount: 2,
};

const NO_SAMPLES: SamplePointDto[] = [];
const NO_EVENTS: AlertEvent[] = [];

function makeEvent(
  id: string,
  type: AlertEvent["type"],
  occurredAt: string,
  title: string
): AlertEvent {
  return {
    id,
    type,
    occurredAt,
    severity: "warning",
    title,
    body: "",
    replay: false,
    sample: {
      gridOn: false,
      batterySoc: 42,
      generationPowerKw: 0,
      totalActivePowerKw: 1.6,
      faultId: 0,
      acInputVoltage: 0,
      maxHeatSinkTempC: 46,
    },
  };
}

function renderControl(state: HouseState, recentEvents: AlertEvent[] = NO_EVENTS) {
  return render(
    <ControlRoomView
      state={state}
      samples={NO_SAMPLES}
      recentEvents={recentEvents}
      alarmSummary={ALARM}
    />
  );
}

describe("ControlRoomView", () => {
  it("shed banner appears only when shedding", () => {
    const { unmount } = renderControl(SHED_STATE);
    expect(screen.getByText(/SHED 0.50 kW/)).toBeInTheDocument();
    unmount();
    renderControl(GRID_STATE);
    expect(screen.queryByText(/SHED/)).not.toBeInTheDocument();
  });

  it("event log lists newest first", () => {
    renderControl(SHED_STATE, [
      makeEvent("early", "grid_lost", "2026-12-13T19:58:00", "Grid lost"),
      makeEvent("late", "load_added", "2026-12-13T21:04:00", "Load added"),
    ]);
    const [newest, oldest] = screen.getAllByRole("listitem");
    expect(newest).toHaveTextContent("21:04 LOAD_ADDED Load added");
    expect(oldest).toHaveTextContent("19:58 GRID_LOST Grid lost");
  });

  it("empty log says so", () => {
    renderControl(SHED_STATE);
    expect(screen.getByText("No alerts since this page opened")).toBeInTheDocument();
  });

  it("stale shows no readings", () => {
    renderControl({ kind: "stale", lastReadingAt: READING.takenAt });
    expect(screen.getByText("No live data")).toBeInTheDocument();
    expect(screen.queryByText("RUNWAY")).not.toBeInTheDocument();
    expect(screen.queryByText("BATTERY")).not.toBeInTheDocument();
  });

  it("battery states show battery, runway, house and budget cells", () => {
    renderControl(SHED_STATE);
    const labels = screen.getAllByRole("term").map((term) => term.textContent);
    expect(labels).toEqual(expect.arrayContaining(["BATTERY", "RUNWAY", "HOUSE", "BUDGET"]));
  });

  it("grid on shows solar, battery, house and grid cells", () => {
    renderControl(GRID_STATE);
    const labels = screen.getAllByRole("term").map((term) => term.textContent);
    expect(labels).toEqual(expect.arrayContaining(["SOLAR", "BATTERY", "HOUSE", "GRID"]));
    expect(labels).not.toContain("RUNWAY");
  });

  it("alarm panel reports status, sounding events and the stream", () => {
    renderControl(SHED_STATE);
    expect(screen.getByText("ARMED")).toBeInTheDocument();
    expect(screen.getByText(/Sounds on: grid lost, low battery/)).toBeInTheDocument();
    expect(screen.getByText(/Stream connected/)).toBeInTheDocument();
  });

  it("root carries the state", () => {
    const { container } = renderControl(SHED_STATE);
    expect(container.firstElementChild).toHaveAttribute("data-house-state", "battery_shed");
  });

  it("says charging, not a negative discharge, when solar charges the battery on battery power", () => {
    renderControl({
      kind: "battery_ok",
      reading: { ...READING, solarKw: 2.4, batteryPowerKw: 0.8 },
      hoursLeft: null,
      budget: { kind: "solar_helping" },
    });
    expect(screen.getByText(/battery charging 800 W/)).toBeInTheDocument();
    expect(screen.queryByText(/discharging/)).not.toBeInTheDocument();
  });

  it("stale shows neither NOMINAL nor LIVE", () => {
    renderControl({ kind: "stale", lastReadingAt: null });
    expect(screen.queryByText("NOMINAL")).not.toBeInTheDocument();
    expect(screen.queryByText("LIVE")).not.toBeInTheDocument();
    expect(screen.getByText("STALE")).toBeInTheDocument();
  });

  it("fault shows FAULT and never NOMINAL", () => {
    renderControl({ kind: "fault", faultId: 7, reading: READING });
    expect(screen.getByText("FAULT")).toBeInTheDocument();
    expect(screen.getByText(/Inverter fault #7/)).toBeInTheDocument();
    expect(screen.queryByText("NOMINAL")).not.toBeInTheDocument();
  });
});
