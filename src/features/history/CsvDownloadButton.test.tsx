import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("CsvDownloadButton", () => {
  const createObjectUrl = vi.fn(() => OBJECT_URL);
  const revokeObjectUrl = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: createObjectUrl, revokeObjectURL: revokeObjectUrl }));
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.mocked(getApiV1ExportDaysCsv).mockReset();
    createObjectUrl.mockClear();
    revokeObjectUrl.mockClear();
  });

  it("downloads the 30-day range through the generated client", async () => {
    vi.mocked(getApiV1ExportDaysCsv).mockResolvedValue({ data: new Blob(["date\n"]) } as never);
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    await waitFor(() => {
      expect(revokeObjectUrl).toHaveBeenCalledWith(OBJECT_URL);
    });
    expect(getApiV1ExportDaysCsv).toHaveBeenCalledWith({ query: RANGE, parseAs: "blob", throwOnError: true });
    expect(createObjectUrl).toHaveBeenCalledOnce();
  });

  it("shows an alert when the download fails", async () => {
    vi.mocked(getApiV1ExportDaysCsv).mockRejectedValue({ error: { code: "forbidden", message: "Export is not allowed" } });
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Export is not allowed");
  });
});
