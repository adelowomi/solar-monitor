import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AlarmController } from "../features/alerts/useAlarm";
import { getApiEventsPushDevicesOptions } from "../lib/api/@tanstack/react-query.gen";
import { createRoutes } from "./routes";

const API_CONFIG = { baseUrl: "https://api.test", apiKey: "test-key" };

const CONTROLLER = {
  status: "armed",
  isStreamConnected: true,
  isPushUnavailable: false,
  activeAlert: null,
  recentEvents: [],
  lastAutoArmOutcome: null,
  wakeLockStatus: "held",
  notifications: { permission: "default", isEnabled: false, toggle: vi.fn(), requestPermission: vi.fn() },
  arm: vi.fn(),
  testAlarm: vi.fn(),
  dismiss: vi.fn(),
} as unknown as AlarmController;

vi.mock("../features/alerts/useAlarm", () => ({ useAlarm: () => CONTROLLER }));
vi.mock("../features/history/HistoryPage", () => ({
  HistoryPage: () => {
    throw new Error("History blew up");
  },
}));

describe("route error boundaries", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("keeps the shell and the alarm pill mounted when a page throws", () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    queryClient.setQueryData(getApiEventsPushDevicesOptions().queryKey, []);
    const router = createMemoryRouter(createRoutes(API_CONFIG), { initialEntries: ["/history"] });
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong on this page");
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("status")).toHaveTextContent("Alarm armed on this computer");
  });

  it("reloads the page from the error screen", () => {
    const reload = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({ reload } as unknown as Location);
    const queryClient = new QueryClient();
    queryClient.setQueryData(getApiEventsPushDevicesOptions().queryKey, []);
    const router = createMemoryRouter(createRoutes(API_CONFIG), { initialEntries: ["/history"] });
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
