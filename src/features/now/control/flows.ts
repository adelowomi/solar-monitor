import type { HouseReading } from "../houseState";
import { BATTERY_FLOW_EPSILON_KW, GRID_PRESENT_VOLTS } from "./batteryDirection";

export interface EnergyFlowPath {
  from: "solar" | "grid" | "battery";
  to: "house" | "battery";
  kw: number;
}

/**
 * Where each kilowatt goes. Solar serves the house first, then the battery; the battery
 * discharges to the house; the grid covers whatever is left, and only while it is on.
 * Solar beyond what the house and battery take is not drawn.
 */
export function deriveFlows(reading: HouseReading): EnergyFlowPath[] {
  const isGridOn = reading.gridVoltage > GRID_PRESENT_VOLTS;
  const chargeKw = Math.max(0, reading.batteryPowerKw);
  const dischargeKw = Math.max(0, -reading.batteryPowerKw);

  const solarToHouseKw = Math.min(reading.solarKw, reading.loadKw);
  const solarToBatteryKw = Math.min(reading.solarKw - solarToHouseKw, chargeKw);
  const batteryToHouseKw = Math.min(dischargeKw, reading.loadKw - solarToHouseKw);
  const houseShortfallKw = reading.loadKw - solarToHouseKw - batteryToHouseKw;
  const chargeShortfallKw = chargeKw - solarToBatteryKw;

  const paths: EnergyFlowPath[] = [
    { from: "solar", to: "house", kw: solarToHouseKw },
    { from: "solar", to: "battery", kw: solarToBatteryKw },
    { from: "battery", to: "house", kw: batteryToHouseKw },
    { from: "grid", to: "house", kw: isGridOn ? houseShortfallKw : 0 },
    { from: "grid", to: "battery", kw: isGridOn ? chargeShortfallKw : 0 },
  ];
  return paths.filter((path) => path.kw >= BATTERY_FLOW_EPSILON_KW);
}
