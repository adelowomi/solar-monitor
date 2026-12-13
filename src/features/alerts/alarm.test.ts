import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAlarm, RESUME_WAIT_MS } from "./alarm";

/** An AudioContext whose resume() parks, as Chrome's does before any user gesture. */
class ParkedAudioContext {
  state: AudioContextState = "suspended";
  sampleRate = 44_100;
  destination = {};
  onstatechange: (() => void) | null = null;
  resume(): Promise<void> {
    return new Promise<void>(() => undefined);
  }
  createBuffer(): object {
    return {};
  }
  createBufferSource(): object {
    return { buffer: null, connect: vi.fn(), start: vi.fn() };
  }
}

describe("createAlarm unlock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", ParkedAudioContext);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("gives up waiting for a parked resume and reports not armed", async () => {
    const alarm = createAlarm();
    let unlockResult: boolean | "pending" = "pending";
    void alarm.unlock().then((isArmed) => { unlockResult = isArmed; });

    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS - 1);
    expect(unlockResult).toBe("pending");

    await vi.advanceTimersByTimeAsync(1);
    expect(unlockResult).toBe(false);
    expect(alarm.isArmed()).toBe(false);
  });
});
