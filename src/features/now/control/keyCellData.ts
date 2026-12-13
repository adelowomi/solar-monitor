import { fmtKwFixed, fmtKwh } from "../../../shared/format";
import { batteryDirection } from "./batteryDirection";
import type { HouseReading, HouseState } from "../houseState";

export interface KeyCell {
  label: string;
  value: string;
  unit: string;
  detail?: string;
}

const PERCENT_UNIT = "%";

function batteryDetail(reading: HouseReading): string | undefined {
  switch (batteryDirection(reading)) {
    case "charging":
      return `+${fmtKwFixed(reading.batteryPowerKw)} charging`;
    case "discharging":
      return `${fmtKwFixed(-reading.batteryPowerKw)} discharging`;
    case "idle":
      return undefined;
  }
}

function readingCells(reading: HouseReading): KeyCell[] {
  return [
    {
      label: "SOLAR",
      value: reading.solarKw.toFixed(2),
      unit: "kW",
      detail: `${fmtKwh(reading.todaySolarKwh)} today`,
    },
    {
      label: "BATTERY",
      value: String(Math.round(reading.socPercent)),
      unit: PERCENT_UNIT,
      detail: batteryDetail(reading),
    },
    {
      label: "HOUSE",
      value: reading.loadKw.toFixed(2),
      unit: "kW",
      detail: `${String(Math.round(reading.loadPercentage))}% of inverter`,
    },
    { label: "GRID", value: String(Math.round(reading.gridVoltage)), unit: "V" },
  ];
}

function batteryCells(
  state: Extract<HouseState, { kind: "battery_ok" | "battery_shed" }>
): KeyCell[] {
  const { reading, hoursLeft, budget } = state;
  const hasBudget = budget.kind === "within" || budget.kind === "over";
  return [
    {
      label: "BATTERY",
      value: String(Math.round(reading.socPercent)),
      unit: PERCENT_UNIT,
      detail: batteryDetail(reading),
    },
    {
      label: "RUNWAY",
      value: hoursLeft === null ? "—" : hoursLeft.toFixed(1),
      unit: hoursLeft === null ? "" : "h",
    },
    {
      label: "HOUSE",
      value: reading.loadKw.toFixed(2),
      unit: "kW",
      detail: `${String(Math.round(reading.loadPercentage))}% of inverter`,
    },
    {
      label: "BUDGET",
      value: hasBudget ? budget.budgetKw.toFixed(2) : "—",
      unit: hasBudget ? "kW" : "",
      detail:
        budget.kind === "solar_helping"
          ? "solar is helping"
          : budget.kind === "unknown"
            ? "unavailable"
            : undefined,
    },
  ];
}

/** The four headline cells for a state; none while there is no trustworthy reading. */
export function buildKeyCells(state: HouseState): KeyCell[] {
  switch (state.kind) {
    case "stale":
      return [];
    case "fault":
    case "grid_on":
      return readingCells(state.reading);
    case "battery_ok":
    case "battery_shed":
      return batteryCells(state);
  }
}

export function buildMinorCells(reading: HouseReading): KeyCell[] {
  return [
    { label: "HEATSINK", value: String(Math.round(reading.heatSinkC)), unit: "°C" },
    { label: "BATT V", value: reading.batteryVoltage.toFixed(1), unit: "V" },
  ];
}
