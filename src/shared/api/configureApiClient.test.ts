import { afterEach, describe, expect, it } from "vitest";
import { client } from "../../lib/api/client.gen";
import { getApiV1Current } from "../../lib/api/sdk.gen";
import { configureApiClient } from "./configureApiClient";
import { describeLoadError } from "./describeLoadError";
import { SunhouseApiError } from "./envelope";

const HTTP_UNAUTHORIZED = 401;
const HTTP_SERVER_ERROR = 500;

function respondWith(response: Response): void {
  client.setConfig({ fetch: () => Promise.resolve(response) });
}

async function errorFromCurrent(): Promise<unknown> {
  try {
    await getApiV1Current({ throwOnError: true });
  } catch (error) {
    return error;
  }
  throw new Error("expected the request to fail");
}

describe("configureApiClient", () => {
  afterEach(() => {
    client.setConfig({ fetch: undefined });
  });

  it("turns a 401 into a readable API-key error", async () => {
    configureApiClient({ baseUrl: "https://api.test", apiKey: "wrong-key" });
    respondWith(new Response("", { status: HTTP_UNAUTHORIZED }));
    const error = await errorFromCurrent();
    expect(error).toBeInstanceOf(SunhouseApiError);
    expect((error as SunhouseApiError).status).toBe(HTTP_UNAUTHORIZED);
    expect(describeLoadError(error)).toBe("Invalid or missing API key");
  });

  it("keeps the real status when the body has no message", async () => {
    configureApiClient({ baseUrl: "https://api.test", apiKey: "key" });
    configureApiClient({ baseUrl: "https://api.test", apiKey: "key" });
    respondWith(new Response("", { status: HTTP_SERVER_ERROR }));
    const error = await errorFromCurrent();
    expect(describeLoadError(error)).toBe("Request failed (HTTP 500)");
  });

  it("never reports HTTP 0 for an error without a status", () => {
    expect(describeLoadError({})).not.toContain("HTTP 0");
  });
});
