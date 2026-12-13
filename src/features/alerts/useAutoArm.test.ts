import { act, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Alarm } from "./alarm";
import { useAutoArm } from "./useAutoArm";

const STORAGE_KEY = "sunhouse_autoarm_last_load";

interface FakeAlarm extends Alarm {
  unlock: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
  suspend: () => void;
  armExternally: () => void;
}

type UnlockResult = "arms" | "blocked" | "throws";

function createFakeAlarm(...results: UnlockResult[]): FakeAlarm {
  const listeners = new Set<(isArmed: boolean) => void>();
  const queue = [...results];
  let isArmed = false;
  const announce = () => {
    listeners.forEach((listener) => { listener(isArmed); });
  };
  // Like the real alarm, every failed unlock announces "not armed" before it settles.
  const unlock = vi.fn(() => {
    const next = queue.shift() ?? "blocked";
    isArmed = next === "arms";
    if (!isArmed) announce();
    return next === "throws" ? Promise.reject(new Error("blocked")) : Promise.resolve(isArmed);
  });
  return {
    unlock,
    isArmed: () => isArmed,
    play: vi.fn(),
    stop: vi.fn(),
    onStateChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    suspend() {
      isArmed = false;
      announce();
    },
    armExternally() {
      isArmed = true;
      announce();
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

  it("arms on a phone tap, where the browser only allows sound at the end of the tap", async () => {
    // Touch input grants user activation on pointerup/touchend, not pointerdown,
    // so the pointerdown unlock is refused and the tap's end must try again.
    const alarm = createFakeAlarm("blocked", "blocked", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });

    await settleAfter(() => { fireEvent.pointerDown(document, { pointerType: "touch" }); });
    await settleAfter(() => { fireEvent.pointerUp(document, { pointerType: "touch" }); });
    expect(alarm.unlock).toHaveBeenCalledTimes(3);
    expect(alarm.isArmed()).toBe(true);
  });

  it("arms on touchend for browsers without pointer events", async () => {
    const alarm = createFakeAlarm("blocked", "arms");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    await settleAfter(() => { fireEvent.touchEnd(document); });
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

  it("does not loop when a failed unlock announces not-armed", async () => {
    const alarm = createFakeAlarm("blocked");
    renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await settleAfter(() => undefined);
    await settleAfter(() => undefined);
    expect(alarm.unlock).toHaveBeenCalledTimes(1);
  });

  it("ignores a suspend announced while an attempt is already pending", async () => {
    const alarm = createFakeAlarm();
    let finishUnlock: (isUnlocked: boolean) => void = () => undefined;
    alarm.unlock.mockImplementationOnce(
      () => new Promise<boolean>((resolve) => { finishUnlock = resolve; })
    );
    renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await settleAfter(() => { alarm.suspend(); });
    await settleAfter(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(alarm.unlock).toHaveBeenCalledTimes(1);
    await settleAfter(() => { finishUnlock(true); });
  });

  it("leaves no gesture listeners when an explicit arm lands before a failing attempt ends", async () => {
    const alarm = createFakeAlarm();
    let finishUnlock: (isUnlocked: boolean) => void = () => undefined;
    alarm.unlock.mockImplementationOnce(
      () => new Promise<boolean>((resolve) => { finishUnlock = resolve; })
    );
    renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await settleAfter(() => { alarm.armExternally(); });
    await settleAfter(() => { finishUnlock(false); });
    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(1);
  });

  it("arms on the first gesture when the browser parks the load's unlock", async () => {
    const alarm = createFakeAlarm("arms");
    alarm.unlock.mockImplementationOnce(() => new Promise<boolean>(() => undefined));
    const addListener = vi.spyOn(document, "addEventListener");
    const removeListener = vi.spyOn(document, "removeEventListener");
    const { result } = renderHook(() => useAutoArm({ alarm, isArmIntended: true }));
    await settleAfter(() => undefined);
    expect(addListener).toHaveBeenCalledWith("pointerdown", expect.any(Function));
    expect(addListener).toHaveBeenCalledWith("keydown", expect.any(Function));

    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
    expect(removeListener).toHaveBeenCalledWith("pointerdown", expect.any(Function));
    expect(removeListener).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(result.current.lastLoadOutcome).toBe("needed_click");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("needed_click");

    await settleAfter(() => { fireEvent.pointerDown(document); });
    expect(alarm.unlock).toHaveBeenCalledTimes(2);
  });

  it("records the outcome for the page load only, not for intent that appears later", async () => {
    const alarm = createFakeAlarm("arms");
    const { result, rerender } = renderHook(
      ({ isArmIntended }) => useAutoArm({ alarm, isArmIntended }),
      { initialProps: { isArmIntended: false } }
    );
    rerender({ isArmIntended: true });
    await settleAfter(() => undefined);
    expect(alarm.unlock).toHaveBeenCalledTimes(1);
    expect(result.current.lastLoadOutcome).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("does not rewrite the load outcome when intent flips off and on again", async () => {
    const alarm = createFakeAlarm("blocked", "arms");
    const { result, rerender } = renderHook(
      ({ isArmIntended }) => useAutoArm({ alarm, isArmIntended }),
      { initialProps: { isArmIntended: true } }
    );
    await waitFor(() => { expect(result.current.lastLoadOutcome).toBe("needed_click"); });
    rerender({ isArmIntended: false });
    rerender({ isArmIntended: true });
    await settleAfter(() => undefined);
    expect(result.current.lastLoadOutcome).toBe("needed_click");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("needed_click");
  });
});
