import { describe, expect, it } from "vitest";
import { fmtClock } from "./format";

describe("fmtClock", () => {
  it("formats a valid time as HH:MM", () => {
    expect(fmtClock(new Date(2026, 11, 13, 0, 10))).toBe("00:10");
  });

  it("shows a dash for an invalid date instead of throwing", () => {
    expect(fmtClock(new Date("not a date"))).toBe("—");
  });
});
