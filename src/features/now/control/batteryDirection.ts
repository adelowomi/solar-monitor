import type { HouseReading } from "../houseState";

/** Below this, battery flow is noise and the battery counts as idle. */
export const BATTERY_FLOW_EPSILON_KW = 0.05;
export const SOLAR_PRODUCING_KW = 0.05;
/** Grid voltage above this means the grid is really feeding the house. */
export const GRID_PRESENT_VOLTS = 50;

export type BatteryDirection = "charging" | "discharging" | "idle";

/** The inverter reports discharge as negative power. */
export function batteryDirection(reading: HouseReading): BatteryDirection {
  if (reading.batteryPowerKw > BATTERY_FLOW_EPSILON_KW) return "charging";
  if (reading.batteryPowerKw < -BATTERY_FLOW_EPSILON_KW) return "discharging";
  return "idle";
}
