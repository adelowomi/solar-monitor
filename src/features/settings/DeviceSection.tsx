import { Volume2 } from "lucide-react";
import { useId } from "react";
import type { AutoArmOutcome, WakeLockStatus } from "../../shared/alertEvent";
import {
  MAX_ALARM_DURATION_SECONDS,
  MAX_ALARM_VOLUME,
  MIN_ALARM_DURATION_SECONDS,
  MIN_ALARM_VOLUME,
  useDeviceSettings,
  type NowView,
  type WakeLockPreference,
} from "../../shared/deviceSettings";
import type { NotificationControls } from "../../shared/notificationControls";
import { SegmentedControl } from "../../shared/ui/SegmentedControl";
import { AutoArmGuide } from "./AutoArmGuide";
import styles from "./DeviceSection.module.css";
import { EventSoundList } from "./EventSoundList";
import fieldStyles from "./fields.module.css";
import { GroupPanel } from "./GroupPanel";
import { DEVICE_SECTION } from "./settingsSections";
import { PushDevices } from "./PushDevices";
import { ToggleField } from "./ToggleField";

const VIEW_OPTIONS: { value: NowView; label: string }[] = [
  { value: "signal", label: "Signal" },
  { value: "control", label: "Control room" },
];

const WAKE_LOCK_OPTIONS: { value: WakeLockPreference; label: string }[] = [
  { value: "device_default", label: "Device default" },
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];

const WAKE_LOCK_NOTES: Record<WakeLockStatus, string | null> = {
  held: "The screen is being kept awake while the alarm is armed.",
  unsupported: "This browser cannot keep the screen awake.",
  refused: "The browser refused to keep the screen awake.",
  idle: null,
};

const PERCENT = 100;
const VOLUME_STEP = 0.05;

function isWakeLockPreference(value: string): value is WakeLockPreference {
  return WAKE_LOCK_OPTIONS.some((option) => option.value === value);
}

interface DeviceSectionProps {
  onTestAlarm: () => void;
  isAlarmArmed: boolean;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
  notifications: NotificationControls;
}

export function DeviceSection({
  onTestAlarm,
  isAlarmArmed,
  lastAutoArmOutcome,
  wakeLockStatus,
  notifications,
}: DeviceSectionProps) {
  const { settings, updateSettings } = useDeviceSettings();
  const volumeId = useId();
  const durationId = useId();
  const wakeLockId = useId();
  const wakeLockNote = WAKE_LOCK_NOTES[wakeLockStatus];

  return (
    <GroupPanel title={DEVICE_SECTION.title} anchorId={DEVICE_SECTION.anchorId}>
      <p className={styles.note}>Stored in this browser only.</p>
      <div className={fieldStyles.field}>
        <span className={fieldStyles.label}>Default view</span>
        <SegmentedControl
          label="Default view"
          options={VIEW_OPTIONS}
          value={settings.defaultView}
          onChange={(defaultView) => {
            updateSettings({ defaultView });
          }}
        />
      </div>
      <div className={fieldStyles.field}>
        <label htmlFor={volumeId} className={fieldStyles.label}>
          Volume ({Math.round(settings.alarmVolume * PERCENT)}%)
        </label>
        <input
          id={volumeId}
          type="range"
          min={MIN_ALARM_VOLUME}
          max={MAX_ALARM_VOLUME}
          step={VOLUME_STEP}
          className={fieldStyles.range}
          value={settings.alarmVolume}
          onChange={(event) => {
            updateSettings({ alarmVolume: Number.parseFloat(event.target.value) });
          }}
        />
      </div>
      <div className={fieldStyles.field}>
        <label htmlFor={durationId} className={fieldStyles.label}>
          Siren duration ({settings.alarmDurationSeconds}s)
        </label>
        <input
          id={durationId}
          type="range"
          min={MIN_ALARM_DURATION_SECONDS}
          max={MAX_ALARM_DURATION_SECONDS}
          step={1}
          className={fieldStyles.range}
          value={settings.alarmDurationSeconds}
          onChange={(event) => {
            updateSettings({
              alarmDurationSeconds: Number.parseInt(event.target.value, 10) || MIN_ALARM_DURATION_SECONDS,
            });
          }}
        />
      </div>
      <div className={styles.testRow}>
        <button type="button" className={styles.actionButton} disabled={!isAlarmArmed} onClick={onTestAlarm}>
          <Volume2 size={14} aria-hidden="true" />
          Test alarm
        </button>
        {isAlarmArmed ? null : <span className={fieldStyles.hint}>Arm the alarm first (top bar)</span>}
      </div>
      {notifications.permission === "granted" ? (
        <ToggleField
          label="Browser notifications"
          hint="Show a desktop notification when an alert arrives."
          isChecked={notifications.isEnabled}
          onChange={notifications.toggle}
        />
      ) : (
        <div className={fieldStyles.field}>
          <div className={fieldStyles.text}>
            <span className={fieldStyles.label}>Browser notifications</span>
            <span className={fieldStyles.hint}>
              {notifications.permission === "denied"
                ? "Blocked in the browser settings for this site."
                : "Allow notifications to see alerts when this tab is in the background."}
            </span>
          </div>
          {notifications.permission === "denied" ? null : (
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => void notifications.requestPermission()}
            >
              Enable browser notifications
            </button>
          )}
        </div>
      )}
      <EventSoundList />
      <div className={fieldStyles.field}>
        <div className={fieldStyles.text}>
          <label htmlFor={wakeLockId} className={fieldStyles.label}>
            Keep the screen awake while armed
          </label>
          {wakeLockNote ? <span className={fieldStyles.hint}>{wakeLockNote}</span> : null}
        </div>
        <select
          id={wakeLockId}
          className={fieldStyles.select}
          value={settings.wakeLockPreference}
          onChange={(event) => {
            if (isWakeLockPreference(event.target.value)) {
              updateSettings({ wakeLockPreference: event.target.value });
            }
          }}
        >
          {WAKE_LOCK_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <AutoArmGuide lastAutoArmOutcome={lastAutoArmOutcome} />
      <PushDevices />
    </GroupPanel>
  );
}
