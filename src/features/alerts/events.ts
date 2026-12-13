import { ALERT_EVENT_TYPES, type AlarmPlaybackSettings, type AlertEvent } from "../../shared/alertEvent";

// Partial: stored settings can lack an entry for an event type, which means "do not sound".
interface SoundSettings {
  alarmEvents: Partial<AlarmPlaybackSettings["alarmEvents"]>;
}

interface ClaimInput {
  event: AlertEvent;
  settings: SoundSettings;
  isArmed: boolean;
}

const REPLAY_FRESHNESS_MS = 2 * 60_000;

export function parseAlertEvent(data: string): AlertEvent | null {
  try {
    const raw: unknown = JSON.parse(data);
    if (typeof raw !== "object" || raw === null) return null;
    const candidate = raw as Record<string, unknown>;
    if (!ALERT_EVENT_TYPES.some((eventType) => eventType === candidate.type)) return null;
    if (typeof candidate.id !== "string") return null;
    // A bad timestamp would make the replay-freshness check and the clock display misbehave.
    if (typeof candidate.occurredAt !== "string" || Number.isNaN(Date.parse(candidate.occurredAt))) return null;
    return { ...candidate, replay: Boolean(candidate.replay) } as unknown as AlertEvent;
  } catch (error) {
    console.warn("Ignoring a malformed alert event", error);
    return null;
  }
}

/**
 * A replayed event only makes noise if it is still fresh — waking a laptop at
 * 07:00 must not blare about a 03:00 outage.
 */
export function shouldSound(event: AlertEvent, settings: SoundSettings): boolean {
  if (!settings.alarmEvents[event.type]?.sound) return false;
  if (!event.replay) return true;
  const age = Date.now() - new Date(event.occurredAt).getTime();
  return age <= REPLAY_FRESHNESS_MS;
}

/**
 * Whether this surface should claim the event's id in the shared dedupe store.
 *
 * The store is device-wide and first-writer-wins, so a surface that will not
 * actually alert must NOT claim the id — if it does, it suppresses the service
 * worker's push and the device gets neither a siren nor a notification. Claim
 * only what you will act on.
 */
export function shouldClaimEventId({ event, settings, isArmed }: ClaimInput): boolean {
  return isArmed && shouldSound(event, settings);
}
