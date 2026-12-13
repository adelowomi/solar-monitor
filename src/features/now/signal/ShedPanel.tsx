import { fmtClock, fmtKwFixed } from "../../../shared/format";
import type { LoadStep } from "../loadSteps";
import styles from "./ShedPanel.module.css";

interface ShedPanelProps {
  reason: "over_budget" | "low_battery";
  socPercent: number;
  /** How much load to drop to reach sunrise; null when no budget is known. */
  shedKw: number | null;
  /** A big load that came on recently, if any. */
  recentStep: LoadStep | null;
}

function instruction({ reason, socPercent, shedKw }: ShedPanelProps): string | null {
  if (reason === "low_battery") {
    return `Battery is low (${String(Math.round(socPercent))}%). Switch off everything you can.`;
  }
  return shedKw === null ? null : `About ${fmtKwFixed(shedKw)}.`;
}

export function ShedPanel(props: ShedPanelProps) {
  const detail = instruction(props);
  return (
    <section className={styles.panel}>
      <h2 className={styles.title}>Switch something off</h2>
      {detail !== null ? <p className={styles.detail}>{detail}</p> : null}
      {props.recentStep ? (
        <p className={styles.detail}>{`Something big came on at ${fmtClock(props.recentStep.at)}.`}</p>
      ) : null}
    </section>
  );
}
