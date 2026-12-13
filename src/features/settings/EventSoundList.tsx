import { ALERT_EVENT_TYPES, type AlarmTone, type AlertEventType } from "../../shared/alertEvent";
import { useDeviceSettings } from "../../shared/deviceSettings";
import styles from "./EventSoundList.module.css";

const TONES: AlarmTone[] = ["siren", "chime", "pulse", "alert"];

const EVENT_LABELS: Record<AlertEventType, string> = {
  grid_lost: "Grid lost",
  grid_restored: "Grid restored",
  low_battery: "Low battery",
  inverter_hot: "Inverter hot",
  fault_detected: "Fault detected",
  long_outage: "Long outage",
  load_added: "Load added on battery",
};

function isAlarmTone(value: string): value is AlarmTone {
  return TONES.some((tone) => tone === value);
}

export function EventSoundList() {
  const { settings, updateSettings } = useDeviceSettings();

  function updateEvent(type: AlertEventType, patch: Partial<{ sound: boolean; tone: AlarmTone }>) {
    updateSettings({
      alarmEvents: { ...settings.alarmEvents, [type]: { ...settings.alarmEvents[type], ...patch } },
    });
  }

  return (
    <ul className={styles.list}>
      {ALERT_EVENT_TYPES.map((type) => {
        const eventSetting = settings.alarmEvents[type];
        const label = EVENT_LABELS[type];
        return (
          <li key={type} className={styles.row}>
            <span className={styles.name}>{label}</span>
            <select
              aria-label={`Tone for ${label}`}
              className={styles.select}
              value={eventSetting.tone}
              disabled={!eventSetting.sound}
              onChange={(event) => {
                if (isAlarmTone(event.target.value)) updateEvent(type, { tone: event.target.value });
              }}
            >
              {TONES.map((tone) => (
                <option key={tone} value={tone}>
                  {tone}
                </option>
              ))}
            </select>
            <input
              type="checkbox"
              aria-label={`Sound for ${label}`}
              className={styles.checkbox}
              checked={eventSetting.sound}
              onChange={(event) => {
                updateEvent(type, { sound: event.target.checked });
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}
