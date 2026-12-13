import { useEffect, useState } from "react";
import type { AutoArmOutcome } from "../../shared/alertEvent";
import type { Alarm } from "./alarm";

const STORAGE_KEY = "sunhouse_autoarm_last_load";

interface UseAutoArmOptions {
  alarm: Alarm;
  isArmIntended: boolean;
}

function readStoredOutcome(): AutoArmOutcome | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "armed_without_click" || stored === "needed_click" ? stored : null;
  } catch (error) {
    console.warn("Could not read the last auto-arm outcome", error);
    return null;
  }
}

function storeOutcome(outcome: AutoArmOutcome): void {
  try {
    localStorage.setItem(STORAGE_KEY, outcome);
  } catch (error) {
    console.warn("Could not store the auto-arm outcome", error);
  }
}

/**
 * Keeps the alarm armed whenever the browser allows it, and otherwise arms it
 * on the first click or key press anywhere on the page. A laptop left open on
 * the dashboard exists only to keep the siren armed, so a reload, a suspended
 * audio context or a tab returning to the foreground must not leave it silent.
 */
export function useAutoArm({ alarm, isArmIntended }: UseAutoArmOptions): {
  lastLoadOutcome: AutoArmOutcome | null;
} {
  const [lastLoadOutcome, setLastLoadOutcome] = useState<AutoArmOutcome | null>(readStoredOutcome);

  useEffect(() => {
    if (!isArmIntended) return;

    let isDisposed = false;
    let hasGestureListeners = false;

    const tryUnlock = async (): Promise<boolean> => {
      try {
        return await alarm.unlock();
      } catch (error) {
        console.warn("Auto-arm could not unlock the alarm", error);
        return false;
      }
    };

    const detachGestureListeners = () => {
      hasGestureListeners = false;
      document.removeEventListener("pointerdown", handleGesture);
      document.removeEventListener("keydown", handleGesture);
    };

    const attachGestureListeners = () => {
      if (hasGestureListeners || isDisposed) return;
      hasGestureListeners = true;
      document.addEventListener("pointerdown", handleGesture);
      document.addEventListener("keydown", handleGesture);
    };

    const attemptUnlock = async (): Promise<boolean> => {
      const isUnlocked = await tryUnlock();
      if (isDisposed) return isUnlocked;
      if (isUnlocked) detachGestureListeners();
      else attachGestureListeners();
      return isUnlocked;
    };

    // One-shot: the next gesture is spent on this attempt, and a failed attempt
    // re-attaches so the following gesture can try again.
    function handleGesture(): void {
      detachGestureListeners();
      void attemptUnlock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && !alarm.isArmed()) void attemptUnlock();
    };

    const stopListeningToState = alarm.onStateChange((isArmed) => {
      if (isArmed) detachGestureListeners();
      else void attemptUnlock();
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    void attemptUnlock().then((isUnlocked) => {
      if (isDisposed) return;
      const outcome: AutoArmOutcome = isUnlocked ? "armed_without_click" : "needed_click";
      storeOutcome(outcome);
      setLastLoadOutcome(outcome);
    });

    return () => {
      isDisposed = true;
      detachGestureListeners();
      stopListeningToState();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [alarm, isArmIntended]);

  return { lastLoadOutcome };
}
