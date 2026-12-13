import { useOutletContext } from "react-router";
import { SettingsPage } from "../features/settings/SettingsPage";
import type { AutoArmOutcome, WakeLockStatus } from "../shared/alertEvent";

export interface SettingsRouteContext {
  onTestAlarm: () => void;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
}

export function SettingsRoute() {
  const { onTestAlarm, lastAutoArmOutcome, wakeLockStatus } = useOutletContext<SettingsRouteContext>();
  return (
    <SettingsPage onTestAlarm={onTestAlarm} lastAutoArmOutcome={lastAutoArmOutcome} wakeLockStatus={wakeLockStatus} />
  );
}
