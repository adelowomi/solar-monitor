import { toSunhouseApiError } from "../../shared/api/envelope";

// The generated client throws the raw response body, which carries no status.
const STATUS_UNKNOWN = 0;

/** A readable message for whatever a failed query threw. */
export function describeLoadError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return toSunhouseApiError(error, STATUS_UNKNOWN).message;
}
