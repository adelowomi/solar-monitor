import { useCallback, useState } from "react";
import {
  ALERT_EVENT_TYPES,
  type AlarmEventSetting,
  type AlarmTone,
  type AlertEventType,
} from "./alertEvent";

const STORAGE_KEY = "sunhouse_settings";
const ALARM_TONES: readonly AlarmTone[] = ["siren", "chime", "pulse", "alert"];

export type NowView = "signal" | "control";
export type WakeLockPreference = "device_default" | "on" | "off";

export interface DeviceSettings {
  alarmArmIntent: boolean;
  alarmDurationSeconds: number;
  alarmVolume: number;
  alarmEvents: Record<AlertEventType, AlarmEventSetting>;
  defaultView: NowView;
  wakeLockPreference: WakeLockPreference;
}

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  alarmArmIntent: false,
  alarmDurationSeconds: 20,
  alarmVolume: 0.8,
  alarmEvents: {
    grid_lost: { sound: true, tone: "siren" },
    grid_restored: { sound: false, tone: "chime" },
    low_battery: { sound: false, tone: "pulse" },
    inverter_hot: { sound: false, tone: "pulse" },
    fault_detected: { sound: false, tone: "alert" },
    long_outage: { sound: false, tone: "pulse" },
    load_added: { sound: true, tone: "alert" },
  },
  defaultView: "signal",
  wakeLockPreference: "device_default",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAlarmTone(value: unknown): value is AlarmTone {
  return ALARM_TONES.some((tone) => tone === value);
}

function mergeAlarmEvents(stored: unknown): Record<AlertEventType, AlarmEventSetting> {
  const storedEvents = isRecord(stored) ? stored : {};
  const merged = { ...DEFAULT_DEVICE_SETTINGS.alarmEvents };
  for (const eventType of ALERT_EVENT_TYPES) {
    const entry = storedEvents[eventType];
    if (isRecord(entry) && typeof entry.sound === "boolean" && isAlarmTone(entry.tone)) {
      merged[eventType] = { sound: entry.sound, tone: entry.tone };
    }
  }
  return merged;
}

/**
 * Settings saved by the old app carry keys the server now owns and lack event
 * types added since, so only known keys are picked and each falls back to its
 * default when missing or malformed.
 */
export function mergeStoredSettings(stored: unknown): DeviceSettings {
  if (!isRecord(stored)) return DEFAULT_DEVICE_SETTINGS;
  const defaults = DEFAULT_DEVICE_SETTINGS;
  const { alarmArmIntent, alarmDurationSeconds, alarmVolume, defaultView, wakeLockPreference } =
    stored;
  return {
    alarmArmIntent: typeof alarmArmIntent === "boolean" ? alarmArmIntent : defaults.alarmArmIntent,
    alarmDurationSeconds:
      typeof alarmDurationSeconds === "number" ? alarmDurationSeconds : defaults.alarmDurationSeconds,
    alarmVolume: typeof alarmVolume === "number" ? alarmVolume : defaults.alarmVolume,
    alarmEvents: mergeAlarmEvents(stored.alarmEvents),
    defaultView: defaultView === "signal" || defaultView === "control" ? defaultView : defaults.defaultView,
    wakeLockPreference:
      wakeLockPreference === "on" || wakeLockPreference === "off" || wakeLockPreference === "device_default"
        ? wakeLockPreference
        : defaults.wakeLockPreference,
  };
}

function loadSettings(): DeviceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DEVICE_SETTINGS;
    return mergeStoredSettings(JSON.parse(raw));
  } catch (error) {
    console.warn("Could not read stored device settings", error);
    return DEFAULT_DEVICE_SETTINGS;
  }
}

export function useDeviceSettings(): {
  settings: DeviceSettings;
  updateSettings: (patch: Partial<DeviceSettings>) => void;
} {
  const [settings, setSettingsState] = useState<DeviceSettings>(loadSettings);

  const updateSettings = useCallback((patch: Partial<DeviceSettings>) => {
    setSettingsState((previous) => {
      const next = { ...previous, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        console.warn("Could not save device settings", error);
      }
      return next;
    });
  }, []);

  return { settings, updateSettings };
}
