import { STATUS_UNKNOWN, toSunhouseApiError } from "./envelope";

/**
 * A readable message for whatever a failed query threw. HTTP failures arrive as
 * SunhouseApiError (see configureApiClient), whose message already reflects the
 * status, such as "Invalid or missing API key" for a 401.
 */
export function describeLoadError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return toSunhouseApiError(error, STATUS_UNKNOWN).message;
}
