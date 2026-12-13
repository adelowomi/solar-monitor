import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../api/types";
import { mergeStoredSettings, type StoredSettings } from "./useSettings";

describe("mergeStoredSettings", () => {
  it("fills in alarm settings for event types added after the settings were saved", () => {
    const savedBeforeLoadAdded: StoredSettings = {
      alarmEvents: { grid_lost: { sound: false, tone: "chime" } },
    };

    const merged = mergeStoredSettings(savedBeforeLoadAdded);

    expect(merged.alarmEvents.load_added).toEqual(DEFAULT_SETTINGS.alarmEvents.load_added);
    expect(merged.alarmEvents.grid_lost).toEqual({ sound: false, tone: "chime" });
  });
});
