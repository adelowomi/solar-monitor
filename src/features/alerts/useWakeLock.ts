import { useEffect, useState } from "react";
import type { WakeLockStatus } from "../../shared/alertEvent";
import type { DeviceSettings } from "../../shared/deviceSettings";

type HeldOrRefused = "held" | "refused" | "pending";

function getWakeLock(): WakeLock | undefined {
  return (navigator as Partial<Navigator>).wakeLock;
}

export function resolveWakeLockActive(
  preference: DeviceSettings["wakeLockPreference"],
  isFinePointer: boolean
): boolean {
  switch (preference) {
    case "on":
      return true;
    case "off":
      return false;
    case "device_default":
      return isFinePointer;
  }
}

/** A mouse or trackpad means a laptop or desktop, which is what stays open to keep the alarm armed. */
export function detectFinePointer(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
}

/** Holds the screen awake while active. The browser drops the lock whenever the tab is hidden, so it is requested again on return. */
export function useWakeLock({ isActive }: { isActive: boolean }): { status: WakeLockStatus } {
  const [outcome, setOutcome] = useState<HeldOrRefused>("pending");
  const isSupported = getWakeLock() !== undefined;

  useEffect(() => {
    const wakeLock = getWakeLock();
    if (!isActive || !wakeLock) return;

    let isDisposed = false;
    let sentinel: WakeLockSentinel | null = null;

    // The browser drops the lock on its own (tab hidden, battery saver), so "held" must follow it.
    const handleRelease = () => {
      if (!isDisposed) setOutcome("pending");
    };

    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        const acquired = await wakeLock.request("screen");
        if (isDisposed) {
          await acquired.release();
          return;
        }
        sentinel = acquired;
        acquired.addEventListener("release", handleRelease);
        setOutcome("held");
      } catch (error) {
        console.warn("Could not keep the screen awake", error);
        if (!isDisposed) setOutcome("refused");
      }
    };

    const handleVisibilityChange = () => { void acquire(); };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void acquire();

    return () => {
      isDisposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      setOutcome("pending");
      void sentinel?.release().catch((error: unknown) => {
        console.warn("Could not release the wake lock", error);
      });
    };
  }, [isActive]);

  if (!isActive) return { status: "idle" };
  if (!isSupported) return { status: "unsupported" };
  return { status: outcome === "pending" ? "idle" : outcome };
}
