import { describe, it, expect, vi } from "vitest";
import { parseAlertEvent, shouldSound, shouldClaimEventId } from "./events";
import type { AlarmPlaybackSettings, AlertEvent } from "../../shared/alertEvent";

const base = {
  id: "evt-1",
  type: "grid_lost",
  occurredAt: new Date().toISOString(),
  severity: "critical",
  title: "Grid lost",
  body: "Mains dropped.",
  replay: false,
  sample: {
    gridOn: false, batterySoc: 80, generationPowerKw: 1.2,
    totalActivePowerKw: 0.9, faultId: 0, acInputVoltage: 0, maxHeatSinkTempC: 44,
  },
};

describe("parseAlertEvent", () => {
  it("parses a valid payload", () => {
    expect(parseAlertEvent(JSON.stringify(base))?.type).toBe("grid_lost");
  });

  it("returns null for malformed JSON", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(parseAlertEvent("{not json")).toBeNull();
  });

  it("returns null for an unknown event type", () => {
    expect(parseAlertEvent(JSON.stringify({ ...base, type: "wat" }))).toBeNull();
  });
});

// Mirrors the shipped defaults: only grid_lost and load_added sound.
const SHIPPED_ALARM_SETTINGS: AlarmPlaybackSettings = {
  alarmDurationSeconds: 20,
  alarmVolume: 0.8,
  alarmEvents: {
    grid_lost: { sound: true, tone: "siren" },
    grid_restored: { sound: false, tone: "chime" },
    low_battery: { sound: false, tone: "pulse" },
    inverter_hot: { sound: false, tone: "pulse" },
    fault_detected: { sound: false, tone: "alert" },
    long_outage: { sound: false, tone: "pulse" },
    load_added: { sound: true, tone: "alert" },
  },
};

const MINUTE_MS = 60_000;

function eventWith(overrides: Record<string, unknown> = {}): AlertEvent {
  const event = parseAlertEvent(JSON.stringify({ ...base, ...overrides }));
  if (!event) throw new Error("test event failed to parse");
  return event;
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE_MS).toISOString();
}

describe("shouldSound", () => {
  it("sounds grid_lost by default", () => {
    expect(shouldSound(eventWith(), SHIPPED_ALARM_SETTINGS)).toBe(true);
  });

  it("does not sound grid_restored by default", () => {
    expect(shouldSound(eventWith({ type: "grid_restored" }), SHIPPED_ALARM_SETTINGS)).toBe(false);
  });

  it("sounds a fresh replayed event", () => {
    expect(shouldSound(eventWith({ replay: true }), SHIPPED_ALARM_SETTINGS)).toBe(true);
  });

  it("does not sound a replayed event older than two minutes", () => {
    const stale = eventWith({ replay: true, occurredAt: minutesAgo(5) });
    expect(shouldSound(stale, SHIPPED_ALARM_SETTINGS)).toBe(false);
  });

  it("still sounds a live event older than two minutes", () => {
    const stale = eventWith({ occurredAt: minutesAgo(5) });
    expect(shouldSound(stale, SHIPPED_ALARM_SETTINGS)).toBe(true);
  });
});

describe("shouldClaimEventId", () => {
  const settings = SHIPPED_ALARM_SETTINGS;

  it("claims when armed and the event sounds", () => {
    expect(shouldClaimEventId({ event: eventWith(), settings, isArmed: true })).toBe(true);
  });

  it("does NOT claim when disarmed, even though the event would sound", () => {
    // The disarmed tab makes no noise. If it claimed the id, the service worker
    // would suppress its push and the device would get nothing at all.
    expect(shouldClaimEventId({ event: eventWith(), settings, isArmed: false })).toBe(false);
  });

  it("does NOT claim an event this device has muted, even when armed", () => {
    const muted = eventWith({ type: "grid_restored" });
    expect(shouldClaimEventId({ event: muted, settings, isArmed: true })).toBe(false);
  });

  it("does NOT claim a stale replayed event", () => {
    const stale = eventWith({ replay: true, occurredAt: minutesAgo(5) });
    expect(shouldClaimEventId({ event: stale, settings, isArmed: true })).toBe(false);
  });
});
