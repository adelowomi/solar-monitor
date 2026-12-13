import { describe, expect, it } from "vitest";
import { SunhouseApiError, selectData, toSunhouseApiError } from "./envelope";

describe("selectData", () => {
  it("returns data", () => {
    expect(selectData({ data: 5 })).toBe(5);
  });

  it("throws on missing data", () => {
    expect(() => selectData({ data: null })).toThrow(SunhouseApiError);
    try {
      selectData({ data: null });
    } catch (error) {
      expect((error as SunhouseApiError).code).toBe("EMPTY_RESPONSE");
    }
  });
});

describe("toSunhouseApiError", () => {
  it("maps the envelope", () => {
    const error = toSunhouseApiError(
      { error: { code: "not_found", message: "No samples yet" } },
      404,
    );
    expect(error.code).toBe("not_found");
    expect(error.message).toBe("No samples yet");
    expect(error.status).toBe(404);
  });

  it("maps 401", () => {
    expect(toSunhouseApiError(undefined, 401).code).toBe("UNAUTHORIZED");
  });

  it("maps 403 and 429", () => {
    expect(toSunhouseApiError(undefined, 403).code).toBe("FORBIDDEN");
    expect(toSunhouseApiError(undefined, 429).code).toBe("RATE_LIMITED");
  });
});
