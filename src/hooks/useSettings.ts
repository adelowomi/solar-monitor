import { useState, useCallback } from "react";
import { DEFAULT_SETTINGS, type UserSettings } from "../api/types";

const STORAGE_KEY = "sunhouse_settings";

/**
 * Stored settings predate any event type added since they were saved, so
 * alarmEvents is merged per key: a new event gets its default instead of
 * being missing from the record.
 */
export type StoredSettings = Omit<Partial<UserSettings>, "alarmEvents"> & {
  alarmEvents?: Partial<UserSettings["alarmEvents"]>;
};

export function mergeStoredSettings(stored: StoredSettings): UserSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    alarmEvents: { ...DEFAULT_SETTINGS.alarmEvents, ...stored.alarmEvents },
  };
}

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return mergeStoredSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettingsState] = useState<UserSettings>(loadSettings);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { settings, updateSettings };
}
