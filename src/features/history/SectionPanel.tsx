import type { ReactNode } from "react";
import styles from "./SectionPanel.module.css";

interface SectionPanelProps {
  title: string;
  children: ReactNode;
}

export function SectionPanel({ title, children }: SectionPanelProps) {
  return (
    <section className={styles.panel}>
      <h3 className={styles.title}>{title}</h3>
      {children}
    </section>
  );
}
