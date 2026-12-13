import { client } from "../../lib/api/client.gen";
import type { ApiConfig } from "../env";
import { toSunhouseApiError } from "./envelope";

/**
 * The generated client throws the bare response body, which has no status, so
 * a 401 would read as a generic failure. Wrap HTTP errors with their status.
 * Network failures (no response) and parse errors on a 2xx pass through as they are.
 */
function attachStatus(error: unknown, response: Response | undefined): unknown {
  if (response === undefined || response.ok) return error;
  return toSunhouseApiError(error, response.status);
}

// The generated operations declare `security`, so `auth` is what makes the
// client send the key.
export function configureApiClient({ baseUrl, apiKey }: ApiConfig): void {
  client.setConfig({ baseUrl, auth: () => apiKey });
  if (!client.interceptors.error.exists(attachStatus)) client.interceptors.error.use(attachStatus);
}
