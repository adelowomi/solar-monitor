import { describe, expect, it } from "vitest";
import { SunhouseApiError } from "../../shared/api/envelope";
import { describePhoneAlarmError } from "./phoneAlarmErrors";

const HTTP_UNPROCESSABLE = 422;
const HTTP_BAD_GATEWAY = 502;

function apiError(code: string, message = "Message from the API", status = HTTP_UNPROCESSABLE): SunhouseApiError {
  return new SunhouseApiError(code, message, status);
}

describe("describePhoneAlarmError", () => {
  it("asks for a token first when adding a phone without one", () => {
    expect(describePhoneAlarmError(apiError("phone_alarms_not_configured"), "addPhone")).toBe(
      "Save a Pushover app token first.",
    );
  });

  it("asks for a token and a phone when testing without them", () => {
    expect(describePhoneAlarmError(apiError("phone_alarms_not_configured"), "test")).toBe(
      "Save a Pushover app token and add at least one phone before sending a test.",
    );
  });

  it("asks to paste the token again when Pushover rejects it", () => {
    expect(describePhoneAlarmError(apiError("invalid_app_token"), "addPhone")).toBe(
      "Pushover rejected the app token. Paste it again.",
    );
  });

  it("explains an unreachable Pushover", () => {
    expect(describePhoneAlarmError(apiError("pushover_unreachable", "down", HTTP_BAD_GATEWAY), "addPhone")).toBe(
      "Could not reach Pushover. Check the connection and try again.",
    );
  });

  it("falls back to the API's message for an unknown code", () => {
    expect(describePhoneAlarmError(apiError("pushover_send_failed", "application token is invalid"), "test")).toBe(
      "application token is invalid",
    );
  });
});
