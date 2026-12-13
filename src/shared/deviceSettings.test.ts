import { describe, expect, it } from "vitest";
import { DEFAULT_DEVICE_SETTINGS, mergeStoredSettings } from "./deviceSettings";

describe("mergeStoredSettings", () => {
  it("drops keys the new app no longer has", () => {
    const merged = mergeStoredSettings({
      batteryCapacityKwh: 32,
      batteryCutoffSocPercent: 10,
      alertGridLost: true,
      alarmVolume: 0.5,
    });

    expect(merged).not.toHaveProperty("batteryCapacityKwh");
    expect(merged).not.toHaveProperty("batteryCutoffSocPercent");
    expect(merged).not.toHaveProperty("alertGridLost");
    expect(merged.alarmVolume).toBe(0.5);
  });

  it("fills alarm events added later", () => {
    const merged = mergeStoredSettings({
      alarmEvents: { grid_lost: { sound: false, tone: "chime" } },
    });

    expect(merged.alarmEvents.load_added).toEqual(DEFAULT_DEVICE_SETTINGS.alarmEvents.load_added);
    expect(merged.alarmEvents.grid_lost).toEqual({ sound: false, tone: "chime" });
  });

  it("survives garbage", () => {
    expect(mergeStoredSettings("nope")).toEqual(DEFAULT_DEVICE_SETTINGS);
    expect(mergeStoredSettings(null)).toEqual(DEFAULT_DEVICE_SETTINGS);
  });

  it("ignores malformed values and keeps the defaults", () => {
    const merged = mergeStoredSettings({
      alarmVolume: "loud",
      alarmEvents: { grid_lost: { sound: "yes", tone: "kazoo" } },
    });

    expect(merged.alarmVolume).toBe(DEFAULT_DEVICE_SETTINGS.alarmVolume);
    expect(merged.alarmEvents.grid_lost).toEqual(DEFAULT_DEVICE_SETTINGS.alarmEvents.grid_lost);
  });
});
