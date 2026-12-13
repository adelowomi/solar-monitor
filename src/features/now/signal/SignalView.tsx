import type { SamplePointDto } from "../../../lib/api/types.gen";
import { fmtKw } from "../../../shared/format";
import type { HouseReading, HouseState } from "../houseState";
import { LoadChart } from "../LoadChart";
import type { LoadStep } from "../loadSteps";
import { LoadMeter } from "./LoadMeter";
import { ReadingsCard, type ReadingRow } from "./ReadingsCard";
import { ShedPanel } from "./ShedPanel";
import { SignalCard } from "./SignalCard";
import { describeSignal } from "./signalCopy";
import styles from "./SignalView.module.css";
import { SunTodayCard } from "./SunTodayCard";
import { SwitchedOnCard } from "./SwitchedOnCard";
import { TodayRow } from "./TodayRow";
import type { TodayStats } from "../useHouseData";

const RECENT_STEP_MINUTES = 15;
const MILLISECONDS_PER_MINUTE = 60_000;
const RECENT_STEP_MS = RECENT_STEP_MINUTES * MILLISECONDS_PER_MINUTE;

interface SignalViewProps {
  state: HouseState;
  samples: SamplePointDto[];
  /** Newest first. */
  loadSteps: LoadStep[];
  todaySolar: SamplePointDto[];
  weekGridUptimePercent: number | null;
  today: TodayStats | null;
  usableBatteryKwh: number | null;
}

function findRecentStep(steps: LoadStep[], reading: HouseReading): LoadStep | null {
  const [newest] = steps;
  if (!newest) return null;
  const ageMs = reading.takenAt.getTime() - newest.at.getTime();
  return ageMs <= RECENT_STEP_MS ? newest : null;
}

function sunriseBudgetKw(state: Extract<HouseState, { kind: "battery_ok" | "battery_shed" }>): number | null {
  const { budget } = state;
  return budget.kind === "within" || budget.kind === "over" ? budget.budgetKw : null;
}

function batteryRows(reading: HouseReading): ReadingRow[] {
  return [
    { label: "Battery", value: `${String(Math.round(reading.socPercent))}%` },
    { label: "Sun", value: fmtKw(reading.solarKw) },
  ];
}

function GridOnDetails({ reading, weekGridUptimePercent, todaySolar }: {
  reading: HouseReading;
  weekGridUptimePercent: number | null;
  todaySolar: SamplePointDto[];
}) {
  return (
    <>
      <ReadingsCard
        rows={[
          { label: "Sun", value: fmtKw(reading.solarKw) },
          { label: "House", value: fmtKw(reading.loadKw) },
          { label: "Grid", value: `${String(Math.round(reading.gridVoltage))} V` },
        ]}
      />
      <SunTodayCard todaySolar={todaySolar} todaySolarKwh={reading.todaySolarKwh} />
      {weekGridUptimePercent !== null ? (
        <SignalCard title="Grid this week" note={`on ${String(Math.round(weekGridUptimePercent))}% of the time`} />
      ) : null}
    </>
  );
}

function Details({
  state,
  samples,
  loadSteps,
  todaySolar,
  weekGridUptimePercent,
}: Pick<SignalViewProps, "state" | "samples" | "loadSteps" | "todaySolar" | "weekGridUptimePercent">) {
  switch (state.kind) {
    case "stale":
      return null;
    case "fault":
      return (
        <ReadingsCard
          rows={[...batteryRows(state.reading), { label: "House", value: fmtKw(state.reading.loadKw) }]}
        />
      );
    case "grid_on":
      return (
        <GridOnDetails
          reading={state.reading}
          weekGridUptimePercent={weekGridUptimePercent}
          todaySolar={todaySolar}
        />
      );
    case "battery_ok":
    case "battery_shed": {
      const budgetKw = sunriseBudgetKw(state);
      return (
        <>
          <LoadMeter loadKw={state.reading.loadKw} budgetKw={budgetKw} />
          <SignalCard title="Last hour" note={budgetKw !== null ? "dashed: sunrise limit" : undefined}>
            <LoadChart samples={samples} budgetKw={budgetKw} tone="signal" />
          </SignalCard>
          <SwitchedOnCard steps={loadSteps} />
          <ReadingsCard rows={batteryRows(state.reading)} />
        </>
      );
    }
  }
}

export function SignalView(props: SignalViewProps) {
  const { state, loadSteps, today, usableBatteryKwh, ...detailProps } = props;
  const copy = describeSignal(state);

  return (
    <div className={styles.root} data-house-state={state.kind}>
      <div className={styles.body}>
        <div className={styles.primary}>
          <div className={styles.state}>
            <span>{copy.stateLabel}</span>
            {copy.clock ? <span>{copy.clock}</span> : null}
          </div>
          {copy.headline.kind === "number" ? (
            <h1 className={styles.huge}>
              {copy.headline.value}
              <small className={styles.unit}>{copy.headline.unit}</small>
            </h1>
          ) : (
            <h1 className={styles.hugeText}>{copy.headline.text}</h1>
          )}
          <p className={styles.sentence}>{copy.sentence}</p>
          {state.kind === "battery_shed" ? (
            <ShedPanel
              reason={state.reason}
              socPercent={state.reading.socPercent}
              shedKw={state.budget.kind === "over" ? state.budget.shedKw : null}
              recentStep={findRecentStep(loadSteps, state.reading)}
            />
          ) : null}
          <TodayRow state={state} today={today} usableBatteryKwh={usableBatteryKwh} />
        </div>
        <div className={styles.secondary}>
          <Details state={state} loadSteps={loadSteps} {...detailProps} />
        </div>
      </div>
    </div>
  );
}
