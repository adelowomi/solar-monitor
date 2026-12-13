import type { AutoArmOutcome, WakeLockStatus } from "../../shared/alertEvent";
import { AlertsSection } from "./AlertsSection";
import { DeviceSection } from "./DeviceSection";
import { EmailSection } from "./EmailSection";
import { GroupPanel } from "./GroupPanel";
import { HomeSystemSection } from "./HomeSystemSection";
import { PollerSection } from "./PollerSection";
import styles from "./SettingsPage.module.css";
import { WebhookSection } from "./WebhookSection";

interface SettingsPageProps {
  onTestAlarm: () => void;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
}

export function SettingsPage({ onTestAlarm, lastAutoArmOutcome, wakeLockStatus }: SettingsPageProps) {
  return (
    <div className={styles.page}>
      <div>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.subtitle}>This device, the home system and its alerts</p>
      </div>
      <DeviceSection
        onTestAlarm={onTestAlarm}
        lastAutoArmOutcome={lastAutoArmOutcome}
        wakeLockStatus={wakeLockStatus}
      />
      <HomeSystemSection />
      <GroupPanel title="Alerts">
        <div className={styles.subgroups}>
          <AlertsSection />
          <EmailSection />
          <WebhookSection />
        </div>
      </GroupPanel>
      <PollerSection />
    </div>
  );
}
