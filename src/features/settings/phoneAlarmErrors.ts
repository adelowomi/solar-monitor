import { STATUS_UNKNOWN, SunhouseApiError, toSunhouseApiError } from "../../shared/api/envelope";

const MESSAGE_BY_CODE: Record<string, string> = {
  invalid_user_key: "Pushover does not recognise that user key. Copy it again from the Pushover app.",
  duplicate_recipient: "That phone is already on the list.",
  phone_alarms_not_configured: "Save a Pushover app token and add at least one phone before sending a test.",
  pushover_unreachable: "Could not reach Pushover. Check the connection and try again.",
};

/** A readable message for a failed phone alarm call, keyed by the API's error code. */
export function describePhoneAlarmError(error: unknown): string {
  const apiError = error instanceof SunhouseApiError ? error : toSunhouseApiError(error, STATUS_UNKNOWN);
  return MESSAGE_BY_CODE[apiError.code] ?? apiError.message;
}
