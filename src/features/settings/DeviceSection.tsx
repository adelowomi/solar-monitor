import { Volume2 } from "lucide-react";
import { useId } from "react";
import type { AutoArmOutcome, WakeLockStatus } from "../../shared/alertEvent";
import { useDeviceSettings, type NowView, type WakeLockPreference } from "../../shared/deviceSettings";
import { SegmentedControl } from "../../shared/ui/SegmentedControl";
import { AutoArmGuide } from "./AutoArmGuide";
import styles from "./DeviceSection.module.css";
import { EventSoundList } from "./EventSoundList";
import fieldStyles from "./fields.module.css";
import { GroupPanel } from "./GroupPanel";
import { PushDevices } from "./PushDevices";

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
const MIN_DURATION_SECONDS = 5;
const MAX_DURATION_SECONDS = 60;
const VOLUME_STEP = 0.05;

function isWakeLockPreference(value: string): value is WakeLockPreference {
  return WAKE_LOCK_OPTIONS.some((option) => option.value === value);
}

interface DeviceSectionProps {
  onTestAlarm: () => void;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
}

export function DeviceSection({ onTestAlarm, lastAutoArmOutcome, wakeLockStatus }: DeviceSectionProps) {
  const { settings, updateSettings } = useDeviceSettings();
  const volumeId = useId();
  const durationId = useId();
  const wakeLockId = useId();
  const wakeLockNote = WAKE_LOCK_NOTES[wakeLockStatus];

  return (
    <GroupPanel title="This device">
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
          min={0}
          max={1}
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
          min={MIN_DURATION_SECONDS}
          max={MAX_DURATION_SECONDS}
          step={1}
          className={fieldStyles.range}
          value={settings.alarmDurationSeconds}
          onChange={(event) => {
            updateSettings({
              alarmDurationSeconds: Number.parseInt(event.target.value, 10) || MIN_DURATION_SECONDS,
            });
          }}
        />
      </div>
      <button type="button" className={styles.testButton} onClick={onTestAlarm}>
        <Volume2 size={14} aria-hidden="true" />
        Test alarm
      </button>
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
