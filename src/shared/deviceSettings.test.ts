import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DEVICE_SETTINGS,
  MAX_ALARM_DURATION_SECONDS,
  MIN_ALARM_DURATION_SECONDS,
  MIN_ALARM_VOLUME,
  mergeStoredSettings,
} from "./deviceSettings";
import type * as StoreModule from "./deviceSettings";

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

  it("never loads a silent or overdriven volume", () => {
    expect(MIN_ALARM_VOLUME).toBe(0.1);
    expect(mergeStoredSettings({ alarmVolume: 0 }).alarmVolume).toBe(MIN_ALARM_VOLUME);
    expect(mergeStoredSettings({ alarmVolume: -2 }).alarmVolume).toBe(MIN_ALARM_VOLUME);
    expect(mergeStoredSettings({ alarmVolume: 3 }).alarmVolume).toBe(1);
    expect(mergeStoredSettings({ alarmVolume: Number.NaN }).alarmVolume).toBe(DEFAULT_DEVICE_SETTINGS.alarmVolume);
  });

  it("keeps the siren duration between 5 and 60 seconds", () => {
    expect([MIN_ALARM_DURATION_SECONDS, MAX_ALARM_DURATION_SECONDS]).toEqual([5, 60]);
    expect(mergeStoredSettings({ alarmDurationSeconds: 0 }).alarmDurationSeconds).toBe(5);
    expect(mergeStoredSettings({ alarmDurationSeconds: 600 }).alarmDurationSeconds).toBe(60);
    expect(mergeStoredSettings({ alarmDurationSeconds: 30 }).alarmDurationSeconds).toBe(30);
  });
});

describe("useDeviceSettings shared store", () => {
  let store: typeof StoreModule;

  beforeEach(async () => {
    vi.resetModules();
    localStorage.clear();
    store = await import("./deviceSettings");
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("two hook instances writing different keys keep both, and both see both", () => {
    const first = renderHook(() => store.useDeviceSettings());
    const second = renderHook(() => store.useDeviceSettings());

    act(() => {
      first.result.current.updateSettings({ alarmArmIntent: true });
    });
    act(() => {
      second.result.current.updateSettings({ defaultView: "control" });
    });

    const saved = JSON.parse(localStorage.getItem("sunhouse_settings") ?? "{}") as Record<string, unknown>;
    expect(saved).toMatchObject({ alarmArmIntent: true, defaultView: "control" });
    for (const hook of [first, second]) {
      expect(hook.result.current.settings.alarmArmIntent).toBe(true);
      expect(hook.result.current.settings.defaultView).toBe("control");
    }
  });

  it("keeps a change in memory and logs when storage refuses the write", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const hook = renderHook(() => store.useDeviceSettings());

    act(() => {
      hook.result.current.updateSettings({ defaultView: "control" });
    });

    expect(hook.result.current.settings.defaultView).toBe("control");
    expect(warn).toHaveBeenCalledWith("Could not save device settings", expect.any(Error));
  });

  it("builds a write on a raw storage change made between renders", () => {
    const hook = renderHook(() => store.useDeviceSettings());
    localStorage.setItem("sunhouse_settings", JSON.stringify({ alarmArmIntent: true }));

    act(() => {
      hook.result.current.updateSettings({ defaultView: "control" });
    });

    expect(localStorage.getItem("sunhouse_settings")).toContain('"alarmArmIntent":true');
    expect(localStorage.getItem("sunhouse_settings")).toContain('"defaultView":"control"');
  });

  it("picks up settings saved by another tab through the storage event", () => {
    const hook = renderHook(() => store.useDeviceSettings());
    expect(hook.result.current.settings.alarmVolume).toBe(DEFAULT_DEVICE_SETTINGS.alarmVolume);

    act(() => {
      localStorage.setItem("sunhouse_settings", JSON.stringify({ alarmVolume: 0.3 }));
      window.dispatchEvent(new StorageEvent("storage", { key: "sunhouse_settings" }));
    });

    expect(hook.result.current.settings.alarmVolume).toBe(0.3);
  });

  it("warns once when storage cannot be read, not on every render", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const hook = renderHook(() => store.useDeviceSettings());
    hook.rerender();
    hook.rerender();

    expect(warn).toHaveBeenCalledTimes(1);
  });
});
