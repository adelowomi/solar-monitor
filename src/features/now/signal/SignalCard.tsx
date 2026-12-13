import type { ReactNode } from "react";
import styles from "./SignalCard.module.css";

interface SignalCardProps {
  title?: string;
  /** Short note on the right of the title, such as "9.8 kWh". */
  note?: string;
  children?: ReactNode;
}

export function SignalCard({ title, note, children }: SignalCardProps) {
  return (
    <section className={styles.card}>
      {title ? (
        <h2 className={styles.title}>
          {title}
          {note ? <span className={styles.note}>{note}</span> : null}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
