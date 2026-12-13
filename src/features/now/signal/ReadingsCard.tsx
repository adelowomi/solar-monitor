import { SignalCard } from "./SignalCard";
import styles from "./ReadingsCard.module.css";

export interface ReadingRow {
  label: string;
  value: string;
}

interface ReadingsCardProps {
  rows: ReadingRow[];
}

export function ReadingsCard({ rows }: ReadingsCardProps) {
  return (
    <SignalCard title="Right now">
      <dl className={styles.list}>
        {rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt>{row.label}</dt>
            <dd className={styles.value}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </SignalCard>
  );
}
