import { NavLink } from "react-router";
import { Activity, ChartLine, Settings } from "lucide-react";
import styles from "./TabBar.module.css";

export function TabBar() {
  return (
    <nav aria-label="Tabs" className={styles.tabBar}>
      <NavLink to="/" end className={styles.tab}>
        <Activity size={22} aria-hidden="true" />
        Now
      </NavLink>
      <NavLink to="/history" className={styles.tab}>
        <ChartLine size={22} aria-hidden="true" />
        History
      </NavLink>
      <NavLink to="/settings" className={styles.tab}>
        <Settings size={22} aria-hidden="true" />
        Settings
      </NavLink>
    </nav>
  );
}
