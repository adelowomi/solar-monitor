import { useId, type ReactNode } from "react";
import styles from "./GroupPanel.module.css";

interface GroupPanelProps {
  title: string;
  /** Anchor id so the section nav can link to this panel. */
  anchorId?: string;
  /** A group is a top-level heading; a subgroup nests under another group's heading. */
  headingTag?: "h2" | "h3";
  children: ReactNode;
}

export function GroupPanel({ title, anchorId, headingTag: HeadingTag = "h2", children }: GroupPanelProps) {
  const headingId = useId();
  return (
    <section id={anchorId} className={styles.panel} aria-labelledby={headingId}>
      <HeadingTag id={headingId} className={styles.title}>
        {title}
      </HeadingTag>
      {children}
    </section>
  );
}
