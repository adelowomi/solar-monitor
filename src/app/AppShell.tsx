import { useQueryClient } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import { AlarmBanner } from "../features/alerts/AlarmBanner";
import { AlarmPill } from "../features/alerts/AlarmPill";
import { ViewSwitch } from "../features/now/ViewSwitch";
import { useAlarm } from "../features/alerts/useAlarm";
import { useHouseData } from "../features/now/useHouseData";
import { getApiEventsPushDevicesQueryKey } from "../lib/api/@tanstack/react-query.gen";
import { useDeviceSettings } from "../shared/deviceSettings";
import type { ApiConfig } from "../shared/env";
import styles from "./AppShell.module.css";
import type { NowRouteContext } from "./NowRoute";
import type { SettingsRouteContext } from "./SettingsRoute";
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
  const house = useHouseData();
  const queryClient = useQueryClient();
  const isOnNow = useLocation().pathname === "/";
  const alarmSummary = useAlarmSummary({ controller: alarm, settings });
  // Arming registers this device for push, so the Control room's device count is now stale.
  async function handleArm() {
    await alarm.arm();
    await queryClient.invalidateQueries({ queryKey: getApiEventsPushDevicesQueryKey() });
  }
  const outletContext: NowRouteContext & SettingsRouteContext = {
    house,
    recentEvents: alarm.recentEvents,
    alarmSummary,
    onTestAlarm: alarm.testAlarm,
    isAlarmArmed: alarm.status === "armed" || alarm.status === "armed_reconnecting",
    lastAutoArmOutcome: alarm.lastAutoArmOutcome,
    wakeLockStatus: alarm.wakeLockStatus,
    notifications: alarm.notifications,
  };

  return (
    <div className={styles.shell} data-theme={settings.defaultView} data-house-state={house.state.kind}>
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
            onArm={() => void handleArm()}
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
