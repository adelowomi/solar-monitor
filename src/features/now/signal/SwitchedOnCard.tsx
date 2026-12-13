import { fmtClock, fmtKw } from "../../../shared/format";
import type { LoadStep } from "../loadSteps";
import { SignalCard } from "./SignalCard";
import styles from "./SwitchedOnCard.module.css";

const MAX_STEPS_SHOWN = 3;

interface SwitchedOnCardProps {
  /** Newest first. */
  steps: LoadStep[];
}

export function SwitchedOnCard({ steps }: SwitchedOnCardProps) {
  if (steps.length === 0) return null;
  return (
    <SignalCard title="Switched on">
      <ul className={styles.list}>
        {steps.slice(0, MAX_STEPS_SHOWN).map((step) => (
          <li key={step.at.getTime()} className={styles.step}>
            <b className={styles.time}>{fmtClock(step.at)}</b>
            <span>{`+${fmtKw(step.toKw - step.fromKw)}`}</span>
            <span className={styles.total}>{`to ${fmtKw(step.toKw)}`}</span>
          </li>
        ))}
      </ul>
    </SignalCard>
  );
}
