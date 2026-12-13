import type { OvernightForecastDto } from "../../lib/api/types.gen";

const DISCHARGE_EPSILON_KW = 0.05;
const DARK_SOLAR_KW = 0.05;
const MS_PER_HOUR = 3_600_000;

export interface LoadRunwayInput {
  /** `hoursTillSunrise` counts from `asOfUtc`, when the forecast was made. */
  forecast: Pick<OvernightForecastDto, "availableBatteryKwh" | "hoursTillSunrise" | "asOfUtc">;
  /** Negative while discharging, as reported by the inverter. */
  batteryPowerKw: number;
  loadKw: number;
  solarKw: number;
}

export type LoadBudget =
  | { kind: "solar_helping" }
  | { kind: "within"; budgetKw: number; headroomKw: number; sunriseAt: Date }
  | { kind: "over"; budgetKw: number; shedKw: number; sunriseAt: Date };

export interface LoadRunway {
  /** Hours until empty at the current battery drain; null while not discharging. */
  hoursLeft: number | null;
  budget: LoadBudget;
}

/**
 * How long the battery lasts, and the most the house can draw to still reach
 * sunrise. The budget only means something in the dark: with solar producing,
 * battery drain swings with the clouds and a fixed number would mislead.
 */
export function computeLoadRunway(input: LoadRunwayInput): LoadRunway {
  const { forecast, batteryPowerKw, loadKw, solarKw } = input;
  const dischargeKw = -batteryPowerKw;
  const hoursLeft =
    dischargeKw > DISCHARGE_EPSILON_KW ? forecast.availableBatteryKwh / dischargeKw : null;

  if (solarKw > DARK_SOLAR_KW || forecast.hoursTillSunrise <= 0) {
    return { hoursLeft, budget: { kind: "solar_helping" } };
  }

  const budgetKw = forecast.availableBatteryKwh / forecast.hoursTillSunrise;
  const sunriseAt = new Date(Date.parse(forecast.asOfUtc) + forecast.hoursTillSunrise * MS_PER_HOUR);
  const budget: LoadBudget =
    loadKw > budgetKw
      ? { kind: "over", budgetKw, shedKw: loadKw - budgetKw, sunriseAt }
      : { kind: "within", budgetKw, headroomKw: budgetKw - loadKw, sunriseAt };

  return { hoursLeft, budget };
}
