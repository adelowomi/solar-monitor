import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { getApiV1ExportDaysCsv } from "../../lib/api/sdk.gen";
import { CsvDownloadButton } from "./CsvDownloadButton";

vi.mock("../../lib/api/sdk.gen", () => ({ getApiV1ExportDaysCsv: vi.fn() }));

const RANGE = { from: "2026-11-14", to: "2026-12-13" };
const OBJECT_URL = "blob:sunhouse-test";

function renderButton() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <CsvDownloadButton range={RANGE} />
    </QueryClientProvider>,
  );
}

// The component waits this long before revoking, so the browser has started the download.
const REVOKE_DELAY_MS = 1000;

describe("CsvDownloadButton", () => {
  let revokeCallsAtClick = 0;
  let createObjectUrl: MockInstance<typeof URL.createObjectURL>;
  let revokeObjectUrl: MockInstance<typeof URL.revokeObjectURL>;
  let clickLink: MockInstance<(this: HTMLAnchorElement) => void>;

  beforeAll(() => {
    // jsdom has no blob URLs; give URL the methods so they can be spied on.
    for (const method of ["createObjectURL", "revokeObjectURL"] as const) {
      if (!(method in URL)) {
        Object.defineProperty(URL, method, { value: () => "", configurable: true, writable: true });
      }
    }
  });

  beforeEach(() => {
    createObjectUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue(OBJECT_URL);
    revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    clickLink = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      revokeCallsAtClick = revokeObjectUrl.mock.calls.length;
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.mocked(getApiV1ExportDaysCsv).mockReset();
  });

  it("downloads the 30-day range through the generated client", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(getApiV1ExportDaysCsv).mockResolvedValue({ data: new Blob(["date\n"]) } as never);
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    await waitFor(() => {
      expect(clickLink).toHaveBeenCalledOnce();
    });
    const clickedLink = clickLink.mock.contexts[0];
    expect(getApiV1ExportDaysCsv).toHaveBeenCalledWith({ query: RANGE, parseAs: "blob", throwOnError: true });
    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(clickedLink?.href).toBe(OBJECT_URL);
    expect(clickedLink?.download).toBe(`sunhouse-days-${RANGE.from}-to-${RANGE.to}.csv`);
    // Revoking straight after click() can cancel the download in some browsers.
    expect(revokeCallsAtClick).toBe(0);
    expect(revokeObjectUrl).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(REVOKE_DELAY_MS);
    expect(revokeObjectUrl).toHaveBeenCalledWith(OBJECT_URL);
  });

  it("shows an alert when the download fails", async () => {
    vi.mocked(getApiV1ExportDaysCsv).mockRejectedValue({ error: { code: "forbidden", message: "Export is not allowed" } });
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Export is not allowed");
  });
});
