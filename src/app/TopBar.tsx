import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { Sun } from "lucide-react";
import styles from "./TopBar.module.css";

interface TopBarProps {
  viewSwitch?: ReactNode;
  alarmPill: ReactNode;
}

export function TopBar({ viewSwitch, alarmPill }: TopBarProps) {
  return (
    <header className={styles.header}>
      <NavLink to="/" className={styles.brand}>
        <span className={styles.logo}>
          <Sun size={16} aria-hidden="true" />
        </span>
        Sunhouse
      </NavLink>
      <div className={styles.viewSwitch}>{viewSwitch}</div>
      <div className={styles.right}>
        <nav aria-label="Main" className={styles.nav}>
          <NavLink to="/history" className={styles.link}>
            History
          </NavLink>
          <NavLink to="/settings" className={styles.link}>
            Settings
          </NavLink>
        </nav>
        {alarmPill}
      </div>
    </header>
  );
}
