import { fmtKwh } from "../../../shared/format";
import type { HouseState } from "../houseState";
import type { TodayStats } from "../useHouseData";
import styles from "./TodayRow.module.css";

const MISSING = "—";

interface TodayRowProps {
  state: HouseState;
  today: TodayStats | null;
  /** Battery energy above the inverter cutoff; null until the forecast has loaded. */
  usableBatteryKwh: number | null;
}

interface TodayFigure {
  label: string;
  value: string;
}

function figuresFor({ state, today, usableBatteryKwh }: TodayRowProps): TodayFigure[] {
  const usedToday = { label: "Used today", value: today ? fmtKwh(today.usedKwh) : MISSING };
  switch (state.kind) {
    case "stale":
    case "fault":
      return [];
    case "grid_on":
    case "battery_ok":
      return [
        { label: "Sun today", value: fmtKwh(state.reading.todaySolarKwh) },
        usedToday,
        { label: "Grid today", value: today ? `${today.gridOnHours.toFixed(1)} h` : MISSING },
      ];
    case "battery_shed":
      return [
        { label: "Battery", value: `${String(Math.round(state.reading.socPercent))}%` },
        { label: "Usable", value: usableBatteryKwh === null ? MISSING : fmtKwh(usableBatteryKwh) },
        usedToday,
      ];
  }
}

export function TodayRow(props: TodayRowProps) {
  const figures = figuresFor(props);
  if (figures.length === 0) return null;
  return (
    <section className={styles.row} aria-label="Today">
      {figures.map((figure) => (
        <dl key={figure.label} className={styles.figure}>
          <dt className={styles.label}>{figure.label}</dt>
          <dd className={styles.value}>{figure.value}</dd>
        </dl>
      ))}
    </section>
  );
}
