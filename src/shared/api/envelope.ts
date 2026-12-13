export class SunhouseApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_OK = 200;
/** For an error that never got a response, such as a network failure. */
export const STATUS_UNKNOWN = 0;

interface ErrorEnvelope {
  message?: string;
  error?: { code?: string; message?: string };
}

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return typeof value === "object" && value !== null;
}

export function toSunhouseApiError(error: unknown, status: number): SunhouseApiError {
  if (status === HTTP_UNAUTHORIZED) {
    return new SunhouseApiError("UNAUTHORIZED", "Invalid or missing API key", status);
  }
  if (status === HTTP_FORBIDDEN) return new SunhouseApiError("FORBIDDEN", "Forbidden", status);
  if (status === HTTP_TOO_MANY_REQUESTS) {
    return new SunhouseApiError("RATE_LIMITED", "Too many requests", status);
  }
  const envelope = isErrorEnvelope(error) ? error : undefined;
  return new SunhouseApiError(
    envelope?.error?.code ?? "UNKNOWN",
    envelope?.error?.message ??
      envelope?.message ??
      (status === STATUS_UNKNOWN ? "Request failed" : `Request failed (HTTP ${String(status)})`),
    status,
  );
}

/** The TanStack `select` for every envelope query: unwraps `data` or throws. */
export function selectData<T>(envelope: { data?: T | null }): T {
  if (envelope.data === undefined || envelope.data === null) {
    throw new SunhouseApiError("EMPTY_RESPONSE", "The response had no data", HTTP_OK);
  }
  return envelope.data;
}
