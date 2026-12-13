import { render, screen, within } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import type * as RechartsModule from "recharts";
import { describe, expect, it, vi } from "vitest";
import type { SamplePointDto } from "../../../lib/api/types.gen";
import type { HouseReading, HouseState } from "../houseState";
import type { LoadStep } from "../loadSteps";
import { SignalView } from "./SignalView";
import type { TodayStats } from "../useHouseData";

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

const TAKEN_AT = new Date("2026-12-13T21:10:00");
const SUNRISE_AT = new Date("2026-12-14T06:30:00");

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
  takenAt: TAKEN_AT,
};

const SHED_STATE: HouseState = {
  kind: "battery_shed",
  reading: READING,
  hoursLeft: 6.4,
  budget: { kind: "over", budgetKw: 1.1, shedKw: 0.5, sunriseAt: SUNRISE_AT },
  reason: "over_budget",
};

const NO_SAMPLES: SamplePointDto[] = [];
const NO_STEPS: LoadStep[] = [];

const TODAY: TodayStats = { usedKwh: 20.2, gridOnHours: 9.4 };
const USABLE_BATTERY_KWH = 10.2;

function renderSignal(state: HouseState, loadSteps: LoadStep[] = NO_STEPS) {
  return render(
    <SignalView
      state={state}
      samples={NO_SAMPLES}
      loadSteps={loadSteps}
      todaySolar={NO_SAMPLES}
      weekGridUptimePercent={71}
      today={TODAY}
      usableBatteryKwh={USABLE_BATTERY_KWH}
    />,
  );
}

describe("SignalView", () => {
  it("shed state shows the instruction without scrolling content order", () => {
    renderSignal(SHED_STATE);
    const [firstHeading] = screen.getAllByRole("heading");
    expect(firstHeading).toHaveTextContent("6.4");
    expect(firstHeading).toHaveTextContent("h left");
    expect(screen.getByText("Switch something off")).toBeInTheDocument();
    expect(screen.getByText(/About 0.50 kW/)).toBeInTheDocument();
  });

  it("draws the last hour of load when samples exist", () => {
    const samples: SamplePointDto[] = [0, 10].map((minutes) => ({
      takenAt: new Date(TAKEN_AT.getTime() - (10 - minutes) * 60_000).toISOString(),
      generationPowerKw: 0,
      batterySoc: 42,
      batteryPowerKw: -1.6,
      acInputPowerKw: 0,
      totalActivePowerKw: 1.6,
      gridOn: false,
    }));
    render(
      <SignalView
        state={SHED_STATE}
        samples={samples}
        loadSteps={NO_STEPS}
        todaySolar={NO_SAMPLES}
        weekGridUptimePercent={null}
        today={TODAY}
        usableBatteryKwh={USABLE_BATTERY_KWH}
      />,
    );
    expect(screen.getByRole("img", { name: "House load over the last hour" })).toBeInTheDocument();
  });

  it("mentions a recent step but not an old one", () => {
    const recentStep: LoadStep = { at: new Date("2026-12-13T21:04:00"), fromKw: 0.4, toKw: 1.6 };
    const { unmount } = renderSignal(SHED_STATE, [recentStep]);
    expect(screen.getByText(/Something big came on at/)).toBeInTheDocument();
    unmount();

    const oldStep: LoadStep = { at: new Date("2026-12-13T20:30:00"), fromKw: 0.4, toKw: 1.6 };
    renderSignal(SHED_STATE, [oldStep]);
    expect(screen.queryByText(/Something big came on at/)).not.toBeInTheDocument();
  });

  it("low battery tells people to switch everything off", () => {
    renderSignal({ ...SHED_STATE, reason: "low_battery" });
    expect(screen.getByText("Battery is low (42%). Switch off everything you can.")).toBeInTheDocument();
  });

  it.each([
    ["within", { kind: "within", budgetKw: 2, headroomKw: 0.4, sunriseAt: SUNRISE_AT }, /Sunrise is \d/],
    ["solar_helping", { kind: "solar_helping" }, null],
  ] as const)("low battery with a %s budget is never reassuring", (_name, budget, expected) => {
    renderSignal({ kind: "battery_shed", reading: READING, hoursLeft: 6.4, budget, reason: "low_battery" });
    expect(screen.queryByText(/On track/)).toBeNull();
    expect(screen.queryByText(/Solar is covering/)).toBeNull();
    if (expected) expect(screen.getByText(expected)).toBeInTheDocument();
    expect(screen.getByText("Battery is low (42%). Switch off everything you can.")).toBeInTheDocument();
  });

  it("stale state never shows a battery headline", () => {
    renderSignal({ kind: "stale", lastReadingAt: TAKEN_AT });
    expect(screen.getByText("No live data")).toBeInTheDocument();
    expect(screen.getByText(/Last reading \d/)).toBeInTheDocument();
    expect(screen.queryByText(/h left/)).toBeNull();
  });

  it("stale with no reading says so", () => {
    renderSignal({ kind: "stale", lastReadingAt: null });
    expect(screen.getByText("No reading yet")).toBeInTheDocument();
  });

  it("fault state names the fault", () => {
    renderSignal({ kind: "fault", faultId: 7, reading: READING });
    expect(screen.getByText("Inverter fault #7")).toBeInTheDocument();
  });

  it("budget unknown says so", () => {
    renderSignal({
      kind: "battery_ok",
      reading: READING,
      hoursLeft: null,
      budget: { kind: "unknown" },
    });
    expect(screen.getByText("Can't work out the sunrise budget right now")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("42%");
  });

  it("within budget says how much room is left", () => {
    renderSignal({
      kind: "battery_ok",
      reading: READING,
      hoursLeft: 9,
      budget: { kind: "within", budgetKw: 2, headroomKw: 0.4, sunriseAt: SUNRISE_AT },
    });
    expect(screen.getByText(/On track for sunrise \(\d.*\)\. Room for 400 W more\./)).toBeInTheDocument();
    expect(screen.getByText("White line: stay under 2.00 kW to reach sunrise")).toBeInTheDocument();
  });

  it("solar helping says the sun is covering the house", () => {
    renderSignal({
      kind: "battery_ok",
      reading: READING,
      hoursLeft: null,
      budget: { kind: "solar_helping" },
    });
    expect(screen.getByText("Solar is covering the house")).toBeInTheDocument();
  });

  it("grid on shows the battery and the week's uptime", () => {
    renderSignal({ kind: "grid_on", reading: { ...READING, batteryPowerKw: 1.1, gridVoltage: 228 } });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("42%");
    expect(screen.getByText("Battery charging. Use what you like.")).toBeInTheDocument();
    expect(screen.getByText("on 71% of the time")).toBeInTheDocument();
  });

  it("grid on but not charging says it is running on grid power", () => {
    renderSignal({ kind: "grid_on", reading: { ...READING, batteryPowerKw: 0 } });
    expect(screen.getByText("Running on grid power.")).toBeInTheDocument();
  });

  it("root carries the state", () => {
    const { container } = renderSignal(SHED_STATE);
    expect(container.firstElementChild).toHaveAttribute("data-house-state", "battery_shed");
  });

  describe("today row", () => {
    function todayLabels(): string[] {
      const row = screen.getByRole("region", { name: "Today" });
      return within(row).getAllByRole("term").map((label) => label.textContent);
    }

    it.each([
      ["grid_on", { kind: "grid_on", reading: { ...READING, gridVoltage: 228 } }],
      ["battery_ok", { kind: "battery_ok", reading: READING, hoursLeft: 9, budget: { kind: "solar_helping" } }],
    ] satisfies [string, HouseState][])("%s shows sun, used and grid hours", (_name, state) => {
      renderSignal(state);
      expect(todayLabels()).toEqual(["Sun today", "Used today", "Grid today"]);
      const row = screen.getByRole("region", { name: "Today" });
      expect(within(row).getByText("9.8 kWh")).toBeInTheDocument();
      expect(within(row).getByText("20.2 kWh")).toBeInTheDocument();
      expect(within(row).getByText("9.4 h")).toBeInTheDocument();
    });

    it("battery_shed shows battery, usable and used", () => {
      renderSignal(SHED_STATE);
      expect(todayLabels()).toEqual(["Battery", "Usable", "Used today"]);
      const row = screen.getByRole("region", { name: "Today" });
      expect(within(row).getByText("42%")).toBeInTheDocument();
      expect(within(row).getByText("10.2 kWh")).toBeInTheDocument();
    });

    it("stale and fault do not render it", () => {
      const { unmount } = renderSignal({ kind: "stale", lastReadingAt: TAKEN_AT });
      expect(screen.queryByRole("region", { name: "Today" })).toBeNull();
      unmount();
      renderSignal({ kind: "fault", faultId: 7, reading: READING });
      expect(screen.queryByRole("region", { name: "Today" })).toBeNull();
    });

    it("shows a dash for a figure that has not loaded", () => {
      render(
        <SignalView
          state={SHED_STATE}
          samples={NO_SAMPLES}
          loadSteps={NO_STEPS}
          todaySolar={NO_SAMPLES}
          weekGridUptimePercent={null}
          today={null}
          usableBatteryKwh={null}
        />,
      );
      const row = screen.getByRole("region", { name: "Today" });
      expect(within(row).getAllByText("—")).toHaveLength(2);
    });
  });
});
