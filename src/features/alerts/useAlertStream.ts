import { useCallback, useEffect, useRef, useState } from "react";
import { postApiEventsPresence } from "../../lib/api/sdk.gen";
import type { AlarmPlaybackSettings, AlertEvent } from "../../shared/alertEvent";
import { SseParser } from "./sse";
import { markSeen } from "./seen";
import { parseAlertEvent, shouldClaimEventId } from "./events";
import type { Alarm } from "./alarm";

const DEVICE_KEY = "sunhouse_device_id";
const PRESENCE_REFRESH_MS = 60_000;
const HEALTHY_CONNECTION_MS = 10_000;
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;

export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

interface Options {
  apiBase: string;
  apiKey: string;
  settings: AlarmPlaybackSettings;
  alarm: Alarm;
  onEvent?: (event: AlertEvent) => void;
}

export function useAlertStream({ apiBase, apiKey, settings, alarm, onEvent }: Options) {
  const [isConnected, setIsConnected] = useState(false);
  const [activeAlert, setActiveAlert] = useState<AlertEvent | null>(null);
  const lastEventId = useRef<string | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const dismiss = useCallback(() => {
    alarm.stop();
    setActiveAlert(null);
  }, [alarm]);

  useEffect(() => {
    const controller = new AbortController();
    let attempt = 0;
    // A function rather than a local flag: the unmount cleanup flips it while
    // this loop is suspended in an await, and a plain `let` is narrowed to
    // `false` by the compiler.
    const isStopped = () => controller.signal.aborted;

    async function connect() {
      while (!isStopped()) {
        let connectedAt = 0;
        let hasSeenData = false;

        try {
          const url = new URL(`${apiBase}/api/events/stream`);
          url.searchParams.set("deviceId", deviceId());
          url.searchParams.set("armed", String(alarm.isArmed()));

          const headers: Record<string, string> = { "X-Api-Key": apiKey };
          if (lastEventId.current) headers["Last-Event-ID"] = lastEventId.current;

          const res = await fetch(url, { headers, signal: controller.signal });
          if (!res.ok || !res.body) throw new Error(`stream ${String(res.status)}`);

          setIsConnected(true);
          connectedAt = Date.now();

          const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
          const parser = new SseParser();

          for (;;) {
            const { value, done: isDone } = await reader.read();
            if (isDone) break;
            hasSeenData = true;
            for (const frame of parser.push(value)) {
              if (frame.id) lastEventId.current = frame.id;
              const event = parseAlertEvent(frame.data);
              if (!event) continue;

              const willSound = shouldClaimEventId({
                event,
                settings: settingsRef.current,
                isArmed: alarm.isArmed(),
              });

              // Claim the id ONLY if this surface will actually alert. The store is
              // device-wide and first-writer-wins, so a tab that stays silent must not
              // consume the id — doing so suppresses the service worker's push and
              // produces a device that neither sirens nor notifies.
              if (willSound && !(await markSeen(event.id))) continue;
              if (isStopped()) return;

              onEventRef.current?.(event);

              if (willSound) {
                const { tone } = settingsRef.current.alarmEvents[event.type];
                alarm.play(tone, settingsRef.current.alarmDurationSeconds * 1000,
                  settingsRef.current.alarmVolume);
                setActiveAlert(event);
              }
            }
          }
        } catch (error) {
          if (isStopped()) return;
          console.warn("Alert stream interrupted, will reconnect", error);
        }

        // Only treat this as a healthy connection once it actually delivered
        // something, or stayed open a while. A server that accepts and instantly
        // closes (or drops mid-stream) must still escalate the backoff instead
        // of spinning. Runs whether the loop above ended normally or via the
        // catch above.
        if (hasSeenData || (connectedAt > 0 && Date.now() - connectedAt > HEALTHY_CONNECTION_MS)) attempt = 0;

        setIsConnected(false);
        // Backoff 1s -> 30s with jitter.
        const delay = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** attempt++) * (0.5 + Math.random() / 2);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    void connect();
    return () => { controller.abort(); };
  }, [apiBase, apiKey, alarm]);

  // Report arming changes so the server knows whether to fall back to push.
  useEffect(() => {
    const report = (isArmed: boolean) => {
      postApiEventsPresence({
        body: { deviceId: deviceId(), armed: isArmed },
        throwOnError: true,
      }).catch((error: unknown) => {
        console.warn("Could not report alarm presence", error);
      });
    };
    // Presence is best-effort, so a single lost POST could leave the server
    // believing this device is covered — and therefore never push to it.
    // Re-assert the current state periodically so any lost update self-corrects.
    const interval = window.setInterval(() => {
      report(alarm.isArmed());
    }, PRESENCE_REFRESH_MS);
    const unsubscribe = alarm.onStateChange(report);
    return () => {
      window.clearInterval(interval);
      unsubscribe();
    };
  }, [apiBase, apiKey, alarm]);

  return { isConnected, activeAlert, dismiss };
}
