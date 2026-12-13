import { act, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Alarm } from "./alarm";
import { useAutoArm } from "./useAutoArm";

const STORAGE_KEY = "sunhouse_autoarm_last_load";

interface FakeAlarm extends Alarm {
  unlock: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
  suspend: () => void;
}

type UnlockResult = "arms" | "blocked" | "throws";

function createFakeAlarm(...results: UnlockResult[]): FakeAlarm {
  const listeners = new Set<(isArmed: boolean) => void>();
  const queue = [...results];
  const unlock = vi.fn(() => {
    const next = queue.shift() ?? "blocked";
    return next === "throws" ? Promise.reject(new Error("blocked")) : Promise.resolve(next === "arms");
  });
  return {
    unlock,
    isArmed: () => false,
    play: vi.fn(),
    stop: vi.fn(),
    onStateChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    suspend() {
      listeners.forEach((listener) => { listener(false); });
    },
  };
}

/** Runs a browser event, then lets the unlock promise it started settle inside act. */
async function settleAfter(fire: () => void): Promise<void> {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

describe("useAutoArm", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("arms on load when the browser allows it", async () => {
    const alarm = createFakeAlarm("arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("armed_without_click"); });
    expect(localStorage.getItem(STORAGE_KEY)).toBe("armed_without_click");
  });

  it("waits for any click when blocked", async () => {
    const alarm = createFakeAlarm("blocked", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    expect(alarm.unlock).toHaveBeenCalledTimes(1);

    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);

    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
  });

  it("also arms on a key press", async () => {
    const alarm = createFakeAlarm("blocked", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    await settleAfter(() => { fireEvent.keyDown(document, { key: "a" }); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
  });

  it("keeps waiting for a gesture when the gesture's own unlock fails", async () => {
    const alarm = createFakeAlarm("blocked", "blocked", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    await settleAfter(() => { fireEvent.pointerDown(document); });
    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(3);
  });

  it("survives unlock throwing", async () => {
    const alarm = createFakeAlarm("throws", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
  });

  it("re-arms when the context is suspended", async () => {
    const alarm = createFakeAlarm("arms", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("armed_without_click"); });
    await settleAfter(() => { alarm.suspend(); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
  });

  it("re-adds the gesture listeners when re-arming after a suspend fails", async () => {
    const alarm = createFakeAlarm("arms", "blocked", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("armed_without_click"); });
    await settleAfter(() => { alarm.suspend(); });
    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(3);
  });

  it("tries again when the tab becomes visible while not armed", async () => {
    const alarm = createFakeAlarm("blocked", "arms");
    renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(alarm.unlock).toHaveBeenCalledTimes(1); });
    await settleAfter(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
  });

  it("does nothing without intent", () => {
    const alarm = createFakeAlarm("arms");
    renderHook(() => useAutoArm({ alarm, isArmIntended: false }));
    fireEvent.pointerDown(document);
    expect(alarm.unlock).not.toHaveBeenCalled();
  });

  it("removes its listeners on unmount", async () => {
    const alarm = createFakeAlarm("blocked", "arms");
    const { result, unmount } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    unmount();
    fireEvent.pointerDown(document);
    expect(alarm.unlock).toHaveBeenCalledTimes(1);
  });
});
