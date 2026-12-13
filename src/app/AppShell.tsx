import { Outlet, useLocation } from "react-router";
import { AlarmBanner } from "../features/alerts/AlarmBanner";
import { AlarmPill } from "../features/alerts/AlarmPill";
import { ViewSwitch } from "../features/now/ViewSwitch";
import { useAlarm } from "../features/alerts/useAlarm";
import { useDeviceSettings } from "../shared/deviceSettings";
import type { ApiConfig } from "../shared/env";
import styles from "./AppShell.module.css";
import type { NowRouteContext } from "./NowRoute";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import { useAlarmSummary } from "./useAlarmSummary";

interface AppShellProps {
  apiConfig: ApiConfig;
}

// The one place the alarm is mounted: a single stream and audio context for the whole app.
export function AppShell({ apiConfig }: AppShellProps) {
  const { settings, updateSettings } = useDeviceSettings();
  const alarm = useAlarm({
    apiBase: apiConfig.baseUrl,
    apiKey: apiConfig.apiKey,
    settings,
    onArmIntent: () => {
      updateSettings({ alarmArmIntent: true });
    },
  });
  const isOnNow = useLocation().pathname === "/";
  const alarmSummary = useAlarmSummary({ controller: alarm, settings });
  const outletContext: NowRouteContext = { recentEvents: alarm.recentEvents, alarmSummary };

  return (
    <div className={styles.shell}>
      <TopBar
        viewSwitch={
          isOnNow ? (
            <ViewSwitch
              view={settings.defaultView}
              onChange={(view) => {
                updateSettings({ defaultView: view });
              }}
            />
          ) : null
        }
        alarmPill={
          <AlarmPill
            status={alarm.status}
            isPushUnavailable={alarm.isPushUnavailable}
            onArm={() => void alarm.arm()}
            onTest={alarm.testAlarm}
          />
        }
      />
      <AlarmBanner event={alarm.activeAlert} onDismiss={alarm.dismiss} />
      <main className={styles.content}>
        <Outlet context={outletContext} />
      </main>
      <TabBar />
    </div>
  );
}
