import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DEVICE_SETTINGS, type DeviceSettings } from "../../shared/deviceSettings";
import type { Alarm } from "./alarm";
import { useAlarm } from "./useAlarm";

vi.mock("./useAlertStream", () => ({
  deviceId: () => "device-1",
  useAlertStream: () => ({ isConnected: true, activeAlert: null, dismiss: vi.fn() }),
}));

function createFakeAlarm(isUnlockOk: boolean, calls: string[]): Alarm {
  let isArmed = false;
  const listeners = new Set<(isArmedNow: boolean) => void>();
  return {
    unlock: vi.fn(() => {
      calls.push("unlock");
      isArmed = isUnlockOk;
      listeners.forEach((listener) => { listener(isArmed); });
      return Promise.resolve(isUnlockOk);
    }),
    isArmed: () => isArmed,
    play: vi.fn(),
    stop: vi.fn(),
    onStateChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function renderAlarm(options: {
  settings?: Partial<DeviceSettings>;
  isUnlockOk?: boolean;
  isPushOk?: boolean;
  calls: string[];
}) {
  const { calls } = options;
  const alarm = createFakeAlarm(options.isUnlockOk ?? true, calls);
  const registerPush = vi.fn(() => {
    calls.push("registerPush");
    return Promise.resolve(options.isPushOk ?? true);
  });
  const requestNotificationPermission = vi.fn(() => {
    calls.push("requestPermission");
    return Promise.resolve();
  });
  const onArmIntent = vi.fn(() => { calls.push("onArmIntent"); });
  const hook = renderHook(() =>
    useAlarm({
      apiBase: "http://api.test",
      apiKey: "key",
      settings: { ...DEFAULT_DEVICE_SETTINGS, ...options.settings },
      onArmIntent,
      seams: { alarm, registerPush, requestNotificationPermission },
    })
  );
  return { ...hook, alarm };
}

describe("useAlarm", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "wakeLock");
    vi.restoreAllMocks();
  });

  it("arms in order: unlock, notification permission, arm intent, push", async () => {
    const calls: string[] = [];
    const { result } = renderAlarm({ calls });
    await act(async () => { await result.current.arm(); });
    expect(calls).toEqual(["unlock", "requestPermission", "onArmIntent", "registerPush"]);
  });

  it("flags push as unavailable when registration fails", async () => {
    const { result } = renderAlarm({ calls: [], isPushOk: false });
    await act(async () => { await result.current.arm(); });
    expect(result.current.isPushUnavailable).toBe(true);
  });

  it("clears the push warning when registration works", async () => {
    const { result } = renderAlarm({ calls: [], isPushOk: true });
    await act(async () => { await result.current.arm(); });
    expect(result.current.isPushUnavailable).toBe(false);
  });

  it("needs a gesture when intent is set and unlock fails", async () => {
    const { result } = renderAlarm({
      calls: [],
      isUnlockOk: false,
      settings: { alarmArmIntent: true },
    });
    await waitFor(() => { expect(result.current.lastAutoArmOutcome).toBe("needed_click"); });
    expect(result.current.status).toBe("needs_gesture");
  });

  it("reports armed when intent is set and unlock works", async () => {
    const { result } = renderAlarm({ calls: [], settings: { alarmArmIntent: true } });
    await waitFor(() => { expect(result.current.lastAutoArmOutcome).toBe("armed_without_click"); });
  });

  it("is never_armed without intent", () => {
    const { result } = renderAlarm({ calls: [], isUnlockOk: false });
    expect(result.current.status).toBe("never_armed");
    expect(result.current.lastAutoArmOutcome).toBeNull();
  });

  describe("wake lock", () => {
    function installWakeLock() {
      const request = vi.fn().mockResolvedValue(
        Object.assign(new EventTarget(), { release: () => Promise.resolve(), released: false }),
      );
      Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
      return request;
    }

    it("is not requested while the alarm was never armed", async () => {
      const request = installWakeLock();
      renderAlarm({ calls: [], settings: { wakeLockPreference: "on" } });
      await Promise.resolve();
      expect(request).not.toHaveBeenCalled();
    });

    it("is not requested in needs_gesture", async () => {
      const request = installWakeLock();
      const { result } = renderAlarm({
        calls: [],
        isUnlockOk: false,
        settings: { alarmArmIntent: true, wakeLockPreference: "on" },
      });
      await waitFor(() => { expect(result.current.status).toBe("needs_gesture"); });
      expect(request).not.toHaveBeenCalled();
    });

    it("is requested once the alarm is armed", async () => {
      const request = installWakeLock();
      const { result } = renderAlarm({
        calls: [],
        settings: { alarmArmIntent: true, wakeLockPreference: "on" },
      });
      await waitFor(() => { expect(result.current.wakeLockStatus).toBe("held"); });
      expect(request).toHaveBeenCalledWith("screen");
    });
  });
});
