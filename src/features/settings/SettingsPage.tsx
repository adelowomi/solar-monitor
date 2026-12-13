import type { AutoArmOutcome, WakeLockStatus } from "../../shared/alertEvent";
import type { NotificationControls } from "../../shared/notificationControls";
import { AlertsSection } from "./AlertsSection";
import { DeviceSection } from "./DeviceSection";
import { EmailSection } from "./EmailSection";
import { GroupPanel } from "./GroupPanel";
import { HomeSystemSection } from "./HomeSystemSection";
import { PhoneAlarmsSection } from "./PhoneAlarmsSection";
import { PollerSection } from "./PollerSection";
import { SettingsNav } from "./SettingsNav";
import { ALERTS_SECTION } from "./settingsSections";
import styles from "./SettingsPage.module.css";
import { WebhookSection } from "./WebhookSection";

interface SettingsPageProps {
  onTestAlarm: () => void;
  isAlarmArmed: boolean;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
  notifications: NotificationControls;
}

export function SettingsPage({
  onTestAlarm,
  isAlarmArmed,
  lastAutoArmOutcome,
  wakeLockStatus,
  notifications,
}: SettingsPageProps) {
  return (
    <div className={styles.page}>
      <div>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.subtitle}>This device, the home system and its alerts</p>
      </div>
      <div className={styles.layout}>
        <SettingsNav />
        <div className={styles.groups}>
          <DeviceSection
            onTestAlarm={onTestAlarm}
            isAlarmArmed={isAlarmArmed}
            lastAutoArmOutcome={lastAutoArmOutcome}
            wakeLockStatus={wakeLockStatus}
            notifications={notifications}
          />
          <HomeSystemSection />
          <div className={styles.wide}>
            <GroupPanel title={ALERTS_SECTION.title} anchorId={ALERTS_SECTION.anchorId}>
              <div className={styles.subgroups}>
                <AlertsSection />
                <EmailSection />
                <WebhookSection />
              </div>
            </GroupPanel>
          </div>
          <div className={styles.wide}>
            <PhoneAlarmsSection />
          </div>
          <PollerSection />
        </div>
      </div>
    </div>
  );
}
