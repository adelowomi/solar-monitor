import { Outlet } from "react-router";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import styles from "./AppShell.module.css";

export function AppShell() {
  return (
    <div className={styles.shell}>
      <TopBar alarmPill={null} />
      <main className={styles.content}>
        <Outlet />
      </main>
      <TabBar />
    </div>
  );
}
