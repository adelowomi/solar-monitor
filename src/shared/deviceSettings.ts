import { useSyncExternalStore } from "react";
import {
  ALERT_EVENT_TYPES,
  type AlarmEventSetting,
  type AlarmTone,
  type AlertEventType,
} from "./alertEvent";

const STORAGE_KEY = "sunhouse_settings";
const ALARM_TONES: readonly AlarmTone[] = ["siren", "chime", "pulse", "alert"];

// An armed alarm at volume 0 is silent, which is worse than not armed at all.
export const MIN_ALARM_VOLUME = 0.1;
export const MAX_ALARM_VOLUME = 1;
export const MIN_ALARM_DURATION_SECONDS = 5;
export const MAX_ALARM_DURATION_SECONDS = 60;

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

/** A stored number held to its range, or the default when it is not a number at all. */
function clampedNumber(value: unknown, range: { min: number; max: number; fallback: number }): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return range.fallback;
  return Math.min(range.max, Math.max(range.min, value));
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
    alarmDurationSeconds: clampedNumber(alarmDurationSeconds, {
      min: MIN_ALARM_DURATION_SECONDS,
      max: MAX_ALARM_DURATION_SECONDS,
      fallback: defaults.alarmDurationSeconds,
    }),
    alarmVolume: clampedNumber(alarmVolume, {
      min: MIN_ALARM_VOLUME,
      max: MAX_ALARM_VOLUME,
      fallback: defaults.alarmVolume,
    }),
    alarmEvents: mergeAlarmEvents(stored.alarmEvents),
    defaultView: defaultView === "signal" || defaultView === "control" ? defaultView : defaults.defaultView,
    wakeLockPreference:
      wakeLockPreference === "on" || wakeLockPreference === "off" || wakeLockPreference === "device_default"
        ? wakeLockPreference
        : defaults.wakeLockPreference,
  };
}

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSettings: DeviceSettings = DEFAULT_DEVICE_SETTINGS;
// Held only when storage refuses writes, so the change still applies for this session.
let unsavedSettings: DeviceSettings | null = null;

// getSnapshot runs on every render, so a broken storage warns once, not each time.
let hasWarnedAboutReading = false;

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    if (!hasWarnedAboutReading) {
      hasWarnedAboutReading = true;
      console.warn("Could not read stored device settings", error);
    }
    return null;
  }
}

function parseSettings(raw: string | null): DeviceSettings {
  if (!raw) return DEFAULT_DEVICE_SETTINGS;
  try {
    return mergeStoredSettings(JSON.parse(raw));
  } catch (error) {
    console.warn("Could not parse stored device settings", error);
    return DEFAULT_DEVICE_SETTINGS;
  }
}

// Re-reads storage on every snapshot (cached by raw text), so every component
// sees one source of truth and a write from one never clobbers another's.
function getSnapshot(): DeviceSettings {
  if (unsavedSettings) return unsavedSettings;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSettings = parseSettings(raw);
  }
  return cachedSettings;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab saving settings (alarm tones, say) must reach this tab's alarm.
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function saveSettings(patch: Partial<DeviceSettings>): void {
  const next = { ...getSnapshot(), ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    unsavedSettings = null;
  } catch (error) {
    console.warn("Could not save device settings", error);
    unsavedSettings = next;
  }
  listeners.forEach((listener) => {
    listener();
  });
}

export function useDeviceSettings(): {
  settings: DeviceSettings;
  updateSettings: (patch: Partial<DeviceSettings>) => void;
} {
  const settings = useSyncExternalStore(subscribe, getSnapshot);
  return { settings, updateSettings: saveSettings };
}
