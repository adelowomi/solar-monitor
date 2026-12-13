import { useOutletContext } from "react-router";
import { SettingsPage } from "../features/settings/SettingsPage";
import type { AutoArmOutcome, WakeLockStatus } from "../shared/alertEvent";
import type { NotificationControls } from "../shared/notificationControls";

export interface SettingsRouteContext {
  onTestAlarm: () => void;
  isAlarmArmed: boolean;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
  notifications: NotificationControls;
}

export function SettingsRoute() {
  const { onTestAlarm, isAlarmArmed, lastAutoArmOutcome, wakeLockStatus, notifications } =
    useOutletContext<SettingsRouteContext>();
  return (
    <SettingsPage
      onTestAlarm={onTestAlarm}
      isAlarmArmed={isAlarmArmed}
      lastAutoArmOutcome={lastAutoArmOutcome}
      wakeLockStatus={wakeLockStatus}
      notifications={notifications}
    />
  );
}
