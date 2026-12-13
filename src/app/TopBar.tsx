import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { RefreshCw, Sun } from "lucide-react";
import styles from "./TopBar.module.css";

interface TopBarProps {
  viewSwitch?: ReactNode;
  alarmPill: ReactNode;
}

export function TopBar({ viewSwitch, alarmPill }: TopBarProps) {
  const queryClient = useQueryClient();
  const isRefreshing = useIsFetching() > 0;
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
        <button
          type="button"
          className={styles.refresh}
          aria-label="Refresh"
          aria-busy={isRefreshing}
          disabled={isRefreshing}
          onClick={() => void queryClient.invalidateQueries()}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
        {alarmPill}
      </div>
    </header>
  );
}
