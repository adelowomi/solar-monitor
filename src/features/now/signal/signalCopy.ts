import { fmtClock, fmtKw } from "../../../shared/format";
import type { BatteryBudget, HouseState } from "../houseState";

const DISCHARGE_EPSILON_KW = 0.05;
const MILLISECONDS_PER_HOUR = 3_600_000;

export type SignalHeadline =
  | { kind: "number"; value: string; unit: string }
  | { kind: "text"; text: string };

export interface SignalCopy {
  stateLabel: string;
  /** HH:MM shown beside the state label, when there is a reading time to show. */
  clock: string | null;
  headline: SignalHeadline;
  sentence: string;
}

function percentHeadline(socPercent: number): SignalHeadline {
  return { kind: "number", value: String(Math.round(socPercent)), unit: "%" };
}

function batteryHeadline(socPercent: number, hoursLeft: number | null): SignalHeadline {
  if (hoursLeft === null) return percentHeadline(socPercent);
  return { kind: "number", value: hoursLeft.toFixed(1), unit: "h left" };
}

function budgetSentence(budget: BatteryBudget, hoursLeft: number | null, takenAt: Date): string {
  switch (budget.kind) {
    case "unknown":
      return "Can't work out the sunrise budget right now";
    case "solar_helping":
      return "Solar is covering the house";
    case "within":
      return `On track for sunrise (${fmtClock(budget.sunriseAt)}). Room for ${fmtKw(budget.headroomKw)} more.`;
    case "over": {
      const sunrise = `Sunrise is ${fmtClock(budget.sunriseAt)}.`;
      if (hoursLeft === null) return sunrise;
      const runsOutAt = new Date(takenAt.getTime() + hoursLeft * MILLISECONDS_PER_HOUR);
      return `Runs out about ${fmtClock(runsOutAt)}. ${sunrise}`;
    }
  }
}

/** The words on the Signal screen for each house state. */
/** A low battery is never reassured: only the sunrise time, when known. */
function lowBatterySentence(budget: BatteryBudget): string {
  if (budget.kind === "within" || budget.kind === "over") {
    return `Sunrise is ${fmtClock(budget.sunriseAt)}.`;
  }
  return "";
}

export function describeSignal(state: HouseState): SignalCopy {
  switch (state.kind) {
    case "stale":
      return {
        stateLabel: "Reading stale",
        clock: null,
        headline: { kind: "text", text: "No live data" },
        sentence: state.lastReadingAt ? `Last reading ${fmtClock(state.lastReadingAt)}` : "No reading yet",
      };
    case "fault":
      return {
        stateLabel: "Needs attention",
        clock: fmtClock(state.reading.takenAt),
        headline: { kind: "text", text: `Inverter fault #${String(state.faultId)}` },
        sentence: "Check the inverter.",
      };
    case "grid_on":
      return {
        stateLabel: "Grid on",
        clock: fmtClock(state.reading.takenAt),
        headline: percentHeadline(state.reading.socPercent),
        sentence:
          state.reading.batteryPowerKw > DISCHARGE_EPSILON_KW
            ? "Battery charging. Use what you like."
            : "Running on grid power.",
      };
    case "battery_ok":
    case "battery_shed":
      return {
        stateLabel: state.kind === "battery_shed" ? "On battery · shed load" : "On battery",
        clock: fmtClock(state.reading.takenAt),
        headline: batteryHeadline(state.reading.socPercent, state.hoursLeft),
        sentence:
          state.kind === "battery_shed" && state.reason === "low_battery"
            ? lowBatterySentence(state.budget)
            : budgetSentence(state.budget, state.hoursLeft, state.reading.takenAt),
      };
  }
}
