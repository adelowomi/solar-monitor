import { client } from "../../lib/api/client.gen";
import type { ApiConfig } from "../env";

// The generated operations declare `security`, so `auth` is what makes the
// client send the key.
export function configureApiClient({ baseUrl, apiKey }: ApiConfig): void {
  client.setConfig({ baseUrl, auth: () => apiKey });
}
