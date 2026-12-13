import type {
  ConfigurationDto,
  CurrentReadingDto,
  DailyStatDto,
  OvernightForecastDto,
} from "../../lib/api/types.gen";
import { computeLoadRunway, type LoadBudget } from "./loadRunway";

export const STALE_AFTER_SECONDS = 180;
export const DEFAULT_LOW_BATTERY_SOC = 20;
// The forecast is polled every minute; one this old means the API stopped answering.
export const FORECAST_MAX_AGE_MINUTES = 10;

const DISCHARGE_EPSILON_KW = 0.05;
const MILLISECONDS_PER_SECOND = 1000;
const MILLISECONDS_PER_MINUTE = 60 * MILLISECONDS_PER_SECOND;
const PERCENT = 100;
const NO_FAULT = 0;

export interface HouseReading {
  socPercent: number;
  loadKw: number;
  solarKw: number;
  /** Negative while discharging, as reported by the inverter. */
  batteryPowerKw: number;
  gridVoltage: number;
  loadPercentage: number;
  heatSinkC: number;
  batteryVoltage: number;
  todaySolarKwh: number;
  takenAt: Date;
}

export type BatteryBudget = LoadBudget | { kind: "unknown" };

export type HouseState =
  | { kind: "stale"; lastReadingAt: Date | null }
  | { kind: "fault"; faultId: number; reading: HouseReading }
  | { kind: "grid_on"; reading: HouseReading }
  | { kind: "battery_ok"; reading: HouseReading; hoursLeft: number | null; budget: BatteryBudget }
  | {
      kind: "battery_shed";
      reading: HouseReading;
      hoursLeft: number | null;
      budget: BatteryBudget;
      reason: "over_budget" | "low_battery";
    };

export interface HouseInputs {
  reading: CurrentReadingDto | null;
  readingFetchedAt: Date | null;
  isReadingFailing: boolean;
  forecast: Pick<OvernightForecastDto, "availableBatteryKwh" | "hoursTillSunrise" | "asOfUtc"> | null;
  configuration: Pick<
    ConfigurationDto,
    "lowBatterySocThreshold" | "batteryNominalKwh" | "batteryCutoffSocPercent" | "loadAddedThresholdKw"
  > | null;
}

function toHouseReading(reading: CurrentReadingDto): HouseReading {
  return {
    socPercent: reading.batterySoc,
    loadKw: reading.totalActivePowerKw,
    solarKw: reading.generationPowerKw,
    batteryPowerKw: reading.batteryPowerKw,
    gridVoltage: reading.acInputVoltage,
    loadPercentage: reading.loadPercentage,
    heatSinkC: reading.maxHeatSinkTempC,
    batteryVoltage: reading.batteryVoltage,
    todaySolarKwh: reading.pvGeneratedEnergyOfDayKwh,
    takenAt: new Date(reading.takenAt),
  };
}

/** Age the inverter reported, plus how long ago we fetched it. */
function isOutdated(reading: CurrentReadingDto, fetchedAt: Date | null, now: Date): boolean {
  if (fetchedAt === null) return true;
  // `now` ticks every few seconds, so a fetch can land "after" it; never let that shrink the age.
  const secondsSinceFetch = Math.max(0, (now.getTime() - fetchedAt.getTime()) / MILLISECONDS_PER_SECOND);
  return reading.ageSeconds + secondsSinceFetch > STALE_AFTER_SECONDS;
}

function hoursLeftFromConfiguration(
  reading: HouseReading,
  configuration: HouseInputs["configuration"],
): number | null {
  const dischargeKw = -reading.batteryPowerKw;
  if (configuration === null || dischargeKw <= DISCHARGE_EPSILON_KW) return null;
  const usablePercent = Math.max(0, reading.socPercent - configuration.batteryCutoffSocPercent);
  return ((usablePercent / PERCENT) * configuration.batteryNominalKwh) / dischargeKw;
}

/** An old forecast would show a calm budget for a battery that has since drained. */
function currentForecast(forecast: HouseInputs["forecast"], now: Date): HouseInputs["forecast"] {
  if (forecast === null) return null;
  const ageMs = now.getTime() - Date.parse(forecast.asOfUtc);
  // An unparseable timestamp gives NaN, which fails this check and is treated as old.
  return ageMs <= FORECAST_MAX_AGE_MINUTES * MILLISECONDS_PER_MINUTE ? forecast : null;
}

function offGridState(inputs: HouseInputs, reading: HouseReading, now: Date): HouseState {
  const { configuration } = inputs;
  const forecast = currentForecast(inputs.forecast, now);
  const runway =
    forecast === null
      ? null
      : computeLoadRunway({
          forecast,
          batteryPowerKw: reading.batteryPowerKw,
          loadKw: reading.loadKw,
          solarKw: reading.solarKw,
        });
  const hoursLeft = runway ? runway.hoursLeft : hoursLeftFromConfiguration(reading, configuration);
  const budget: BatteryBudget = runway ? runway.budget : { kind: "unknown" };

  const lowBatteryThreshold = configuration?.lowBatterySocThreshold ?? DEFAULT_LOW_BATTERY_SOC;
  if (reading.socPercent <= lowBatteryThreshold) {
    return { kind: "battery_shed", reading, hoursLeft, budget, reason: "low_battery" };
  }
  if (budget.kind === "over") {
    return { kind: "battery_shed", reading, hoursLeft, budget, reason: "over_budget" };
  }
  return { kind: "battery_ok", reading, hoursLeft, budget };
}

/**
 * Decides the whole screen. Precedence: stale, fault, battery (shed or ok),
 * grid on. Anything we cannot trust is stale, so a dead feed during an outage
 * never looks calm.
 */
export function deriveHouseState(inputs: HouseInputs, now: Date): HouseState {
  const { reading, readingFetchedAt, isReadingFailing } = inputs;
  if (reading === null) return { kind: "stale", lastReadingAt: null };
  if (isReadingFailing || isOutdated(reading, readingFetchedAt, now)) {
    return { kind: "stale", lastReadingAt: new Date(reading.takenAt) };
  }

  const houseReading = toHouseReading(reading);
  if (reading.faultId !== NO_FAULT) {
    return { kind: "fault", faultId: reading.faultId, reading: houseReading };
  }
  if (reading.gridOn) return { kind: "grid_on", reading: houseReading };
  return offGridState(inputs, houseReading, now);
}

/** Share of the days' hours the grid was on, or null when no hours were recorded. */
export function gridUptimePercent(
  days: Pick<DailyStatDto, "gridOnHours" | "gridOffHours">[],
): number | null {
  const onHours = days.reduce((total, day) => total + day.gridOnHours, 0);
  const offHours = days.reduce((total, day) => total + day.gridOffHours, 0);
  const totalHours = onHours + offHours;
  return totalHours > 0 ? (onHours / totalHours) * PERCENT : null;
}
