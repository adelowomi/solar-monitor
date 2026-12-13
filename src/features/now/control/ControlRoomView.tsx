import type { SamplePointDto } from "../../../lib/api/types.gen";
import type { AlarmSummary, AlertEvent } from "../../../shared/alertEvent";
import { fmtClock, fmtKw, fmtKwFixed } from "../../../shared/format";
import type { HouseReading, HouseState } from "../houseState";
import { LoadChart } from "../LoadChart";
import { batteryDirection, GRID_PRESENT_VOLTS, SOLAR_PRODUCING_KW } from "./batteryDirection";
import { AlarmPanel } from "./AlarmPanel";
import styles from "./ControlRoomView.module.css";
import { EnergyFlow, type FlowMode } from "./EnergyFlow";
import { EventLog } from "./EventLog";
import { buildKeyCells, buildMinorCells } from "./keyCellData";
import { KeyCells } from "./KeyCells";

const MILLISECONDS_PER_HOUR = 3_600_000;

interface ControlRoomViewProps {
  state: HouseState;
  samples: SamplePointDto[];
  /** Alerts raised since this page opened. */
  recentEvents: AlertEvent[];
  alarmSummary: AlarmSummary;
}

interface StatusLine {
  text: string;
  tag: string;
  tone: "good" | "warning" | "bad" | "idle";
}

function describeBatteryFlow(reading: HouseReading): string {
  const direction = batteryDirection(reading);
  return direction === "idle"
    ? "battery idle"
    : `battery ${direction} ${fmtKw(Math.abs(reading.batteryPowerKw))}`;
}

function describeStatus(state: HouseState): StatusLine {
  switch (state.kind) {
    case "stale":
      return {
        text: state.lastReadingAt
          ? `Last reading ${fmtClock(state.lastReadingAt)}`
          : "No reading yet",
        tag: "STALE",
        tone: "idle",
      };
    case "fault":
      return { text: "Check the inverter.", tag: "FAULT", tone: "bad" };
    case "grid_on": {
      const { reading } = state;
      const battery = `battery ${batteryDirection(reading)}`;
      const solar = reading.solarKw > SOLAR_PRODUCING_KW ? "solar producing" : "no solar";
      return { text: `Grid on · ${battery} · ${solar}`, tag: "NOMINAL", tone: "good" };
    }
    case "battery_ok":
    case "battery_shed": {
      const { reading } = state;
      const text = `On battery · solar ${fmtKw(reading.solarKw)} · ${describeBatteryFlow(reading)}`;
      return { text, tag: "GRID OFF", tone: state.kind === "battery_shed" ? "bad" : "warning" };
    }
  }
}

function headline(state: HouseState): string {
  switch (state.kind) {
    case "stale":
      return "No live data";
    case "fault":
      return `Inverter fault #${String(state.faultId)}`;
    case "grid_on":
    case "battery_ok":
    case "battery_shed":
      return "";
  }
}

function flowModeFor(state: Exclude<HouseState, { kind: "stale" }>): FlowMode {
  switch (state.kind) {
    case "battery_shed":
      return "shed";
    case "battery_ok":
      return "battery";
    case "grid_on":
      return "grid";
    case "fault":
      return state.reading.gridVoltage > GRID_PRESENT_VOLTS ? "grid" : "battery";
  }
}

function ShedBanner({ state }: { state: Extract<HouseState, { kind: "battery_shed" }> }) {
  const { reading, budget, hoursLeft } = state;
  const runsOutAt =
    hoursLeft === null
      ? null
      : new Date(reading.takenAt.getTime() + hoursLeft * MILLISECONDS_PER_HOUR);
  const runsOut = runsOutAt
    ? ` At this load the battery runs out about ${fmtClock(runsOutAt)}.`
    : "";

  if (state.reason === "low_battery" || budget.kind !== "over") {
    return (
      <div className={styles.warn} role="alert">
        <b>LOW BATTERY {String(Math.round(reading.socPercent))}%</b>
        <span>Switch off everything you can.{runsOut}</span>
      </div>
    );
  }
  return (
    <div className={styles.warn} role="alert">
      <b>SHED {fmtKwFixed(budget.shedKw)}</b>
      <span>
        Load is above the sunrise budget of {fmtKwFixed(budget.budgetKw)}.{runsOut}
      </span>
    </div>
  );
}

function peakLoadKw(samples: SamplePointDto[]): number | null {
  if (samples.length === 0) return null;
  return Math.max(...samples.map((sample) => sample.totalActivePowerKw));
}

function chartNote(budgetKw: number | null, samples: SamplePointDto[]): string {
  if (budgetKw !== null) return `- - BUDGET ${fmtKwFixed(budgetKw)}`;
  const peak = peakLoadKw(samples);
  return peak === null ? "" : `PEAK ${fmtKwFixed(peak)}`;
}

function sunriseBudgetKw(state: HouseState): number | null {
  if (state.kind !== "battery_ok" && state.kind !== "battery_shed") return null;
  return state.budget.kind === "within" || state.budget.kind === "over"
    ? state.budget.budgetKw
    : null;
}

function FlowPanel({ reading, mode }: { reading: HouseReading; mode: FlowMode }) {
  return (
    <>
      <section className={styles.panel} aria-labelledby="control-flow-label">
        <h2 id="control-flow-label" className={styles.label}>
          <span>ENERGY FLOW</span>
          <span>LIVE</span>
        </h2>
        <EnergyFlow reading={reading} mode={mode} />
      </section>
      <KeyCells cells={buildMinorCells(reading)} size="minor" />
    </>
  );
}

export function ControlRoomView({
  state,
  samples,
  recentEvents,
  alarmSummary,
}: ControlRoomViewProps) {
  const status = describeStatus(state);
  const statusHeadline = headline(state);
  const budgetKw = sunriseBudgetKw(state);
  const keyCells = buildKeyCells(state);

  return (
    <div className={styles.root} data-house-state={state.kind}>
      <section className={styles.status} data-tone={status.tone} aria-label="House status">
        <span>
          {statusHeadline ? <strong className={styles.headline}>{statusHeadline} </strong> : null}
          {status.text}
        </span>
        <span className={styles.tag} data-tone={status.tone}>
          {status.tag}
        </span>
      </section>
      {state.kind !== "stale" ? (
        <div className={styles.flow}>
          <FlowPanel reading={state.reading} mode={flowModeFor(state)} />
        </div>
      ) : null}
      <div className={styles.center}>
        {state.kind === "battery_shed" ? (
          <div className={styles.banner}>
            <ShedBanner state={state} />
          </div>
        ) : null}
        {keyCells.length > 0 ? (
          <div className={styles.cells}>
            <KeyCells cells={keyCells} size="main" />
          </div>
        ) : null}
        <section className={styles.chart} aria-labelledby="control-load-label">
          <h2 id="control-load-label" className={styles.label}>
            <span>HOUSE LOAD · 60 MIN</span>
            <span>{chartNote(budgetKw, samples)}</span>
          </h2>
          <LoadChart samples={samples} budgetKw={budgetKw} tone="control" />
        </section>
      </div>
      <div className={styles.side}>
        <div className={styles.alarm}>
          <AlarmPanel summary={alarmSummary} />
        </div>
        <div className={styles.log}>
          <EventLog events={recentEvents} />
        </div>
      </div>
    </div>
  );
}
