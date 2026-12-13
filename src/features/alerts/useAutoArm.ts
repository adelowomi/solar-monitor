import { useEffect, useRef, useState } from "react";
import type { AutoArmOutcome } from "../../shared/alertEvent";
import type { Alarm } from "./alarm";

const STORAGE_KEY = "sunhouse_autoarm_last_load";

// Browsers allow sound from different moments of a gesture: a mouse press on
// pointerdown, a touch tap only on pointerup/touchend, a key on keydown.
// Listening to all of them means whichever one carries the permission arms it.
const ARMING_GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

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

  // The outcome describes the page load only. Intent that appears later, after an
  // explicit arm() click, re-runs the effect but must not rewrite it. A ref keeps
  // the mount-time intent stable across StrictMode's second effect run.
  const hadIntentAtLoadRef = useRef(isArmIntended);
  const hasRecordedLoadRef = useRef(false);

  useEffect(() => {
    if (!isArmIntended) return;

    let isDisposed = false;
    // The alarm announces "not armed" during its own failed unlock; without this
    // guard that announcement would start another attempt, forever.
    let isAttempting = false;
    // A gesture's own failed unlock announces "not armed" too, and must not start
    // a second, gesture-less attempt that the browser would refuse anyway.
    let pendingGestureUnlocks = 0;
    let hasGestureListeners = false;

    const tryUnlock = async (): Promise<boolean> => {
      try {
        return await alarm.unlock();
      } catch (error) {
        console.warn("Auto-arm could not unlock the alarm", error);
        return false;
      }
    };

    const recordLoadOutcome = (outcome: AutoArmOutcome) => {
      if (isDisposed || !hadIntentAtLoadRef.current || hasRecordedLoadRef.current) return;
      hasRecordedLoadRef.current = true;
      storeOutcome(outcome);
      setLastLoadOutcome(outcome);
    };

    const detachGestureListeners = () => {
      hasGestureListeners = false;
      for (const gesture of ARMING_GESTURES) document.removeEventListener(gesture, handleGesture);
    };

    const attachGestureListeners = () => {
      if (hasGestureListeners || isDisposed) return;
      hasGestureListeners = true;
      for (const gesture of ARMING_GESTURES) document.addEventListener(gesture, handleGesture);
    };

    const attemptUnlock = async (): Promise<boolean> => {
      if (isAttempting) return alarm.isArmed();
      isAttempting = true;
      let isUnlocked: boolean;
      try {
        isUnlocked = await tryUnlock();
      } finally {
        isAttempting = false;
      }
      if (isDisposed) return isUnlocked;
      if (isUnlocked) detachGestureListeners();
      // An explicit arm() may have armed the alarm while this attempt was failing.
      else if (!alarm.isArmed()) attachGestureListeners();
      return isUnlocked;
    };

    // The gesture is what lets resume() succeed, so it unlocks directly rather than
    // waiting behind an attempt the browser may have parked. Listeners stay until armed.
    function handleGesture(): void {
      pendingGestureUnlocks += 1;
      void tryUnlock().then((isUnlocked) => {
        pendingGestureUnlocks -= 1;
        if (isDisposed || !isUnlocked) return;
        detachGestureListeners();
        recordLoadOutcome("needed_click");
      });
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && !alarm.isArmed()) void attemptUnlock();
    };

    const stopListeningToState = alarm.onStateChange((isArmed) => {
      if (isArmed) {
        detachGestureListeners();
        return;
      }
      attachGestureListeners();
      if (!isAttempting && pendingGestureUnlocks === 0) void attemptUnlock();
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    if (!alarm.isArmed()) attachGestureListeners();
    void attemptUnlock().then((isUnlocked) => {
      recordLoadOutcome(isUnlocked ? "armed_without_click" : "needed_click");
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
