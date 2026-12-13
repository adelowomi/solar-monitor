import { describe, it, expect, vi } from "vitest";
import { parseAlertEvent, shouldSound, shouldClaimEventId } from "./events";
import type { AlertEvent } from "../../shared/alertEvent";
import { DEFAULT_DEVICE_SETTINGS } from "../../shared/deviceSettings";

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

  it("returns null when occurredAt is not a valid date", () => {
    expect(parseAlertEvent(JSON.stringify({ ...base, occurredAt: "yesterday-ish" }))).toBeNull();
    expect(parseAlertEvent(JSON.stringify({ ...base, occurredAt: 12 }))).toBeNull();
    const withoutOccurredAt: Record<string, unknown> = { ...base };
    delete withoutOccurredAt.occurredAt;
    expect(parseAlertEvent(JSON.stringify(withoutOccurredAt))).toBeNull();
  });
});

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
    expect(shouldSound(eventWith(), DEFAULT_DEVICE_SETTINGS)).toBe(true);
  });

  it("does not sound grid_restored by default", () => {
    expect(shouldSound(eventWith({ type: "grid_restored" }), DEFAULT_DEVICE_SETTINGS)).toBe(false);
  });

  it("does not sound, and does not throw, when the stored entry for the type is missing", () => {
    const malformed = { alarmEvents: {} };
    expect(shouldSound(eventWith(), malformed)).toBe(false);
  });

  it("sounds a fresh replayed event", () => {
    expect(shouldSound(eventWith({ replay: true }), DEFAULT_DEVICE_SETTINGS)).toBe(true);
  });

  it("does not sound a replayed event older than two minutes", () => {
    const stale = eventWith({ replay: true, occurredAt: minutesAgo(5) });
    expect(shouldSound(stale, DEFAULT_DEVICE_SETTINGS)).toBe(false);
  });

  it("still sounds a live event older than two minutes", () => {
    const stale = eventWith({ occurredAt: minutesAgo(5) });
    expect(shouldSound(stale, DEFAULT_DEVICE_SETTINGS)).toBe(true);
  });
});

describe("shouldClaimEventId", () => {
  const settings = DEFAULT_DEVICE_SETTINGS;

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
