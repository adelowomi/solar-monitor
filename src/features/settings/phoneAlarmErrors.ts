import { STATUS_UNKNOWN, SunhouseApiError, toSunhouseApiError } from "../../shared/api/envelope";

/** The phone alarm call that failed: the same error code can need different advice per action. */
export type PhoneAlarmAction = "addPhone" | "removePhone" | "test";

const SHARED_MESSAGES: Partial<Record<string, string>> = {
  invalid_user_key: "Pushover does not recognise that user key. Copy it again from the Pushover app.",
  invalid_app_token: "Pushover rejected the app token. Paste it again.",
  duplicate_recipient: "That phone is already on the list.",
  pushover_unreachable: "Could not reach Pushover. Check the connection and try again.",
};

const MESSAGES_BY_ACTION = {
  addPhone: {
    ...SHARED_MESSAGES,
    phone_alarms_not_configured: "Save a Pushover app token first.",
  },
  removePhone: SHARED_MESSAGES,
  test: {
    ...SHARED_MESSAGES,
    phone_alarms_not_configured: "Save a Pushover app token and add at least one phone before sending a test.",
  },
} satisfies Record<PhoneAlarmAction, Partial<Record<string, string>>>;

/** A readable message for a failed phone alarm call; unknown codes fall back to the API's own message. */
export function describePhoneAlarmError(error: unknown, action: PhoneAlarmAction): string {
  const apiError = error instanceof SunhouseApiError ? error : toSunhouseApiError(error, STATUS_UNKNOWN);
  const messages: Partial<Record<string, string>> = MESSAGES_BY_ACTION[action];
  return messages[apiError.code] ?? apiError.message;
}
