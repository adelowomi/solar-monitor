import { useCallback, useEffect, useMemo, useState } from "react";
import type { AlarmStatus, AlertEvent, AutoArmOutcome, WakeLockStatus } from "../../shared/alertEvent";
import type { DeviceSettings } from "../../shared/deviceSettings";
import type { NotificationControls } from "../../shared/notificationControls";
import { createAlarm, type Alarm } from "./alarm";
import { registerPush } from "./push";
import { deviceId, useAlertStream } from "./useAlertStream";
import { useAutoArm } from "./useAutoArm";
import { useNotifications } from "./useNotifications";
import { detectFinePointer, resolveWakeLockActive, useWakeLock } from "./useWakeLock";

const RECENT_EVENT_LIMIT = 50;

/** Replaceable collaborators, so tests can drive arming without real audio, push or permission prompts. */
export interface AlarmSeams {
  alarm: Alarm;
  registerPush: (deviceId: string) => Promise<boolean>;
  requestNotificationPermission: () => Promise<void>;
}

export interface UseAlarmOptions {
  apiBase: string;
  apiKey: string;
  settings: DeviceSettings;
  onArmIntent: () => void;
  seams?: Partial<AlarmSeams>;
}

export interface AlarmController {
  alarm: Alarm;
  status: AlarmStatus;
  isStreamConnected: boolean;
  isPushUnavailable: boolean;
  lastAutoArmOutcome: AutoArmOutcome | null;
  wakeLockStatus: WakeLockStatus;
  notifications: NotificationControls;
  activeAlert: AlertEvent | null;
  recentEvents: AlertEvent[];
  arm: () => Promise<void>;
  testAlarm: () => void;
  dismiss: () => void;
}

function deriveStatus(
  state: { isArmed: boolean; isStreamConnected: boolean; hasArmIntent: boolean }
): AlarmStatus {
  if (state.isArmed) return state.isStreamConnected ? "armed" : "armed_reconnecting";
  return state.hasArmIntent ? "needs_gesture" : "never_armed";
}

export function useAlarm({ apiBase, apiKey, settings, onArmIntent, seams }: UseAlarmOptions): AlarmController {
  const notifications = useNotifications();
  const { notify } = notifications;
  const requestPermission = seams?.requestNotificationPermission ?? notifications.requestPermission;
  const registerDevicePush = seams?.registerPush ?? registerPush;

  const alarm = useMemo(() => seams?.alarm ?? createAlarm(), [seams?.alarm]);
  const [isArmed, setIsArmed] = useState(() => alarm.isArmed());
  useEffect(() => alarm.onStateChange(setIsArmed), [alarm]);
  const { lastLoadOutcome } = useAutoArm({ alarm, isArmIntended: settings.alarmArmIntent });
  const { status: wakeLockStatus } = useWakeLock({
    // Only while armed: a screen kept awake with a silent alarm hides the problem.
    isActive: isArmed && resolveWakeLockActive(settings.wakeLockPreference, detectFinePointer()),
  });
  const [isPushUnavailable, setIsPushUnavailable] = useState(false);
  const [recentEvents, setRecentEvents] = useState<AlertEvent[]>([]);

  // isPushUnavailable is otherwise only set inside arm, so after a reload a
  // device whose push subscription has since been revoked shows no warning
  // until the user re-arms. Check on mount too, whenever arming intent persists,
  // so the degradation stays visible instead of silently disappearing.
  useEffect(() => {
    if (!settings.alarmArmIntent) return;
    if (!("serviceWorker" in navigator)) return;
    // A function, not a local flag: the compiler narrows a flag to `false` across the awaits.
    const controller = new AbortController();
    const isCancelled = () => controller.signal.aborted;
    void (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (!isCancelled()) setIsPushUnavailable(!subscription);
      } catch (error) {
        console.warn("Could not check the push subscription", error);
        if (!isCancelled()) setIsPushUnavailable(true);
      }
    })();
    return () => { controller.abort(); };
  }, [settings.alarmArmIntent]);

  const handleEvent = useCallback(
    (event: AlertEvent) => {
      setRecentEvents((previous) => [event, ...previous].slice(0, RECENT_EVENT_LIMIT));
      notify(event.title, { body: event.body });
    },
    [notify]
  );

  const { isConnected, activeAlert, dismiss } = useAlertStream({
    apiBase,
    apiKey,
    settings,
    alarm,
    onEvent: handleEvent,
  });

  const arm = useCallback(async () => {
    // Single click must do the whole gesture: unlock audio, ask for
    // notification permission, register for push (reach when no tab is
    // armed), and persist intent so a reload can tell the user they're
    // silently disarmed instead of looking fine.
    await alarm.unlock();
    await requestPermission();
    onArmIntent();
    // Push can never be loud — the in-tab siren above is the loud path.
    // This only extends reach to devices with no armed tab; if it fails,
    // arming still succeeds and we surface the degradation instead of
    // hiding it.
    const didRegister = await registerDevicePush(deviceId());
    setIsPushUnavailable(!didRegister);
  }, [alarm, requestPermission, onArmIntent, registerDevicePush]);

  const testAlarm = useCallback(() => {
    alarm.play("siren", settings.alarmDurationSeconds * 1000, settings.alarmVolume);
  }, [alarm, settings.alarmDurationSeconds, settings.alarmVolume]);

  const status = deriveStatus({
    isArmed,
    isStreamConnected: isConnected,
    hasArmIntent: settings.alarmArmIntent,
  });

  return {
    alarm,
    status,
    isStreamConnected: isConnected,
    isPushUnavailable,
    lastAutoArmOutcome: lastLoadOutcome,
    wakeLockStatus,
    notifications: {
      permission: notifications.permission,
      isEnabled: notifications.isEnabled,
      toggle: notifications.toggle,
      requestPermission: notifications.requestPermission,
    },
    activeAlert,
    recentEvents,
    arm,
    testAlarm,
    dismiss,
  };
}
