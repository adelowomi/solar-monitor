import { fmtKw, fmtKwFixed } from "../../../shared/format";
import { SignalCard } from "./SignalCard";
import styles from "./LoadMeter.module.css";

const MIN_SCALE_KW = 2;
const SCALE_HEADROOM = 1.25;
const PERCENT = 100;

interface LoadMeterProps {
  loadKw: number;
  /** The most the house can draw and still reach sunrise; null when there is no budget to show. */
  budgetKw: number | null;
}

export function LoadMeter({ loadKw, budgetKw }: LoadMeterProps) {
  const scaleKw = Math.max(MIN_SCALE_KW, Math.ceil(Math.max(loadKw, budgetKw ?? 0) * SCALE_HEADROOM));
  const toPercent = (valueKw: number) => Math.min(PERCENT, (valueKw / scaleKw) * PERCENT);

  return (
    <SignalCard title="House load" note={`${fmtKw(loadKw)} now`}>
      <div className={styles.meter} role="img" aria-label={`House load ${fmtKw(loadKw)}`}>
        <span className={styles.fill} style={{ width: `${String(toPercent(loadKw))}%` }} />
        {budgetKw !== null ? (
          <em className={styles.mark} style={{ left: `${String(toPercent(budgetKw))}%` }} />
        ) : null}
      </div>
      <div className={styles.legend}>
        <span>0</span>
        <span>{scaleKw} kW</span>
      </div>
      {budgetKw !== null ? (
        <p className={styles.explanation}>
          {`White line: stay under ${fmtKwFixed(budgetKw)} to reach sunrise`}
        </p>
      ) : null}
    </SignalCard>
  );
}
