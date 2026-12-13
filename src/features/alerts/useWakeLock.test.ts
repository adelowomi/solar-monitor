import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveWakeLockActive, useWakeLock } from "./useWakeLock";

function setWakeLock(value: unknown): void {
  Object.defineProperty(navigator, "wakeLock", { value, configurable: true });
}

/** A sentinel the browser can release, which fires "release" like the real one. */
class FakeSentinel extends EventTarget {
  released = false;
  release(): Promise<void> {
    this.released = true;
    this.dispatchEvent(new Event("release"));
    return Promise.resolve();
  }
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "wakeLock");
  vi.restoreAllMocks();
});

describe("useWakeLock", () => {
  it("reports unsupported when navigator.wakeLock is undefined", () => {
    setWakeLock(undefined);
    const { result } = renderHook(() => useWakeLock({ isActive: true }));
    expect(result.current.status).toBe("unsupported");
  });

  it("reports refused when the request rejects", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    setWakeLock({ request: vi.fn().mockRejectedValue(new Error("denied")) });
    const { result } = renderHook(() => useWakeLock({ isActive: true }));
    await waitFor(() => { expect(result.current.status).toBe("refused"); });
  });

  it("reports refused when request throws synchronously", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    setWakeLock({ request: vi.fn(() => { throw new Error("nope"); }) });
    const { result } = renderHook(() => useWakeLock({ isActive: true }));
    await waitFor(() => { expect(result.current.status).toBe("refused"); });
  });

  it("reports held when the request resolves, and releases on unmount", async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release, addEventListener: vi.fn(), released: false });
    setWakeLock({ request });
    const { result, unmount } = renderHook(() => useWakeLock({ isActive: true }));
    await waitFor(() => { expect(result.current.status).toBe("held"); });
    expect(request).toHaveBeenCalledWith("screen");
    unmount();
    expect(release).toHaveBeenCalled();
  });

  it("requests again when the tab becomes visible after the lock was released", async () => {
    const firstSentinel = new FakeSentinel();
    const request = vi.fn().mockResolvedValueOnce(firstSentinel).mockResolvedValue(new FakeSentinel());
    setWakeLock({ request });
    const { result } = renderHook(() => useWakeLock({ isActive: true }));
    await waitFor(() => { expect(result.current.status).toBe("held"); });
    await act(async () => { await firstSentinel.release(); });
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => { expect(request).toHaveBeenCalledTimes(2); });
    await waitFor(() => { expect(result.current.status).toBe("held"); });
  });

  it("stops reporting held when the browser releases the lock", async () => {
    const sentinel = new FakeSentinel();
    setWakeLock({ request: vi.fn().mockResolvedValue(sentinel) });
    const { result } = renderHook(() => useWakeLock({ isActive: true }));
    await waitFor(() => { expect(result.current.status).toBe("held"); });
    await act(async () => { await sentinel.release(); });
    expect(result.current.status).toBe("idle");
  });

  it("stays idle and does not request when inactive", () => {
    const request = vi.fn();
    setWakeLock({ request });
    const { result } = renderHook(() => useWakeLock({ isActive: false }));
    expect(result.current.status).toBe("idle");
    expect(request).not.toHaveBeenCalled();
  });
});

const isMousePointer = true;
const isTouchPointer = false;

describe("resolveWakeLockActive", () => {
  it("follows the pointer type with the device default", () => {
    expect(resolveWakeLockActive("device_default", isMousePointer)).toBe(true);
    expect(resolveWakeLockActive("device_default", isTouchPointer)).toBe(false);
  });

  it("is always active when on and never active when off", () => {
    expect(resolveWakeLockActive("on", isTouchPointer)).toBe(true);
    expect(resolveWakeLockActive("off", isMousePointer)).toBe(false);
  });
});
