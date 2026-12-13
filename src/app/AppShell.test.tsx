import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AlarmController } from "../features/alerts/useAlarm";
import type { HouseData } from "../features/now/useHouseData";
import { getApiEventsPushDevicesOptions, getApiEventsPushDevicesQueryKey } from "../lib/api/@tanstack/react-query.gen";
import type { AlertEvent } from "../shared/alertEvent";
import { App } from "./App";
import { createRoutes } from "./routes";

const API_CONFIG = { baseUrl: "https://api.test", apiKey: "test-key" };

const arm = vi.fn(() => Promise.resolve());
const testAlarm = vi.fn();
const dismiss = vi.fn();
const useAlarmMock = vi.fn();

vi.mock("../features/alerts/useAlarm", () => ({
  useAlarm: (options: unknown): AlarmController => useAlarmMock(options) as AlarmController,
}));

const STALE_HOUSE_DATA: HouseData = {
  state: { kind: "stale", lastReadingAt: null },
  samples: [],
  loadSteps: [],
  forecast: null,
  todaySolar: [],
  weekGridUptimePercent: null,
  today: null,
};

const useHouseDataMock = vi.fn<() => HouseData>();

vi.mock("../features/now/useHouseData", () => ({ useHouseData: () => useHouseDataMock() }));

const GRID_LOST: AlertEvent = {
  id: "event-1",
  type: "grid_lost",
  occurredAt: "2026-12-13T21:00:00Z",
  severity: "critical",
  title: "Grid power lost",
  body: "The house is on battery.",
  replay: false,
  sample: {
    gridOn: false,
    batterySoc: 80,
    generationPowerKw: 0,
    totalActivePowerKw: 1,
    faultId: 0,
    acInputVoltage: 0,
    maxHeatSinkTempC: 40,
  },
};

function controllerFor(overrides: Partial<AlarmController>): AlarmController {
  return {
    status: "never_armed",
    isStreamConnected: false,
    isPushUnavailable: false,
    activeAlert: null,
    recentEvents: [],
    lastAutoArmOutcome: null,
    wakeLockStatus: "idle",
    notifications: { permission: "default", isEnabled: false, toggle: vi.fn(), requestPermission: vi.fn(() => Promise.resolve()) },
    arm,
    testAlarm,
    dismiss,
    ...overrides,
  } as AlarmController;
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(getApiEventsPushDevicesOptions().queryKey, []);
  const router = createMemoryRouter(createRoutes(API_CONFIG), { initialEntries: [path] });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
}

describe("AppShell", () => {
  beforeEach(() => {
    localStorage.clear();
    useAlarmMock.mockReturnValue(controllerFor({}));
    useHouseDataMock.mockReturnValue(STALE_HOUSE_DATA);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the Now page at / with History in the main nav", () => {
    renderAt("/");
    expect(screen.getByRole("radiogroup", { name: "View" })).toBeInTheDocument();
    const mainNav = screen.getByRole("navigation", { name: "Main" });
    expect(within(mainNav).getByRole("link", { name: "History" })).toBeInTheDocument();
  });

  it("switching to Control room persists and shows the Control room", () => {
    const { container, unmount } = renderAt("/");
    expect(container.querySelector('[data-view="signal"]')).not.toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "Control room" }));
    expect(localStorage.getItem("sunhouse_settings")).toContain('"defaultView":"control"');
    expect(container.querySelector('[data-view="control"]')).not.toBeNull();

    unmount();
    const reopened = renderAt("/");
    expect(reopened.container.querySelector('[data-view="control"]')).not.toBeNull();
    expect(screen.getByRole("radio", { name: "Control room" })).toBeChecked();
  });

  it("offers the view switch on Now only", () => {
    renderAt("/history");
    expect(screen.queryByRole("radiogroup", { name: "View" })).toBeNull();
  });

  it("renders the alarm pill in the top bar on every route", () => {
    renderAt("/settings");
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("button", { name: /enable alarm/i })).toBeInTheDocument();
  });

  it("passes the armed state and notification controls to Settings", () => {
    const { unmount } = renderAt("/settings");
    expect(screen.getByRole("button", { name: "Test alarm" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enable browser notifications" })).toBeInTheDocument();
    unmount();

    useAlarmMock.mockReturnValue(controllerFor({ status: "armed" }));
    renderAt("/settings");
    expect(screen.getByRole("button", { name: "Test alarm" })).toBeEnabled();
  });

  it("renders History at /history and Settings at /settings", () => {
    renderAt("/history");
    expect(screen.getByRole("heading", { name: "History" })).toBeInTheDocument();
  });

  it("offers Now, History and Settings in the phone tab bar", () => {
    renderAt("/settings");
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    const tabs = screen.getByRole("navigation", { name: "Tabs" });
    expect(within(tabs).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Now",
      "History",
      "Settings",
    ]);
  });

  it("shows the config-missing screen when env is absent", () => {
    render(<App apiConfig={null} />);
    expect(screen.getByText(/VITE_SUNHOUSE_API_BASE/)).toBeInTheDocument();
  });

  it("mounts one alarm with the API config and saves the arming intent", () => {
    renderAt("/history");

    expect(useAlarmMock).toHaveBeenCalled();
    const options = useAlarmMock.mock.calls[0]?.[0] as {
      apiBase: string;
      apiKey: string;
      onArmIntent: () => void;
    };
    expect(options.apiBase).toBe(API_CONFIG.baseUrl);
    expect(options.apiKey).toBe(API_CONFIG.apiKey);
    act(() => {
      options.onArmIntent();
    });
    expect(localStorage.getItem("sunhouse_settings")).toContain('"alarmArmIntent":true');
  });

  it("arms from the pill on every route", () => {
    renderAt("/settings");
    fireEvent.click(screen.getByRole("button", { name: /enable alarm/i }));
    expect(arm).toHaveBeenCalledTimes(1);
  });

  it("refreshes the push device count after arming", async () => {
    const { queryClient } = renderAt("/settings");
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    fireEvent.click(screen.getByRole("button", { name: /enable alarm/i }));

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: getApiEventsPushDevicesQueryKey() });
    });
  });

  it("shows the banner for an active alert", () => {
    useAlarmMock.mockReturnValue(controllerFor({ status: "armed", activeAlert: GRID_LOST }));
    renderAt("/history");
    expect(screen.getByText("Grid power lost")).toBeInTheDocument();
  });

  it("gives the Control room the alarm summary and recent events", () => {
    useAlarmMock.mockReturnValue(
      controllerFor({ status: "armed", isStreamConnected: true, recentEvents: [GRID_LOST] }),
    );
    localStorage.setItem("sunhouse_settings", JSON.stringify({ defaultView: "control" }));
    renderAt("/");

    expect(screen.getByText("ARMED")).toBeInTheDocument();
    expect(screen.getByText(/Stream connected/)).toBeInTheDocument();
    expect(screen.getByText(/Sounds on: grid lost, load added\./)).toBeInTheDocument();
    expect(screen.getByText(/no phones get push/)).toBeInTheDocument();
  });

  it("shell follows the chosen view", () => {
    localStorage.setItem("sunhouse_settings", JSON.stringify({ defaultView: "control" }));
    const { container } = renderAt("/");
    const shell = container.querySelector("[data-theme]");
    expect(shell).toHaveAttribute("data-theme", "control");

    fireEvent.click(screen.getByRole("radio", { name: "Signal" }));
    expect(shell).toHaveAttribute("data-theme", "signal");
  });

  it("stale shell is grey on Signal", () => {
    const { container } = renderAt("/");
    const shell = container.querySelector("[data-theme]");
    expect(shell).toHaveAttribute("data-theme", "signal");
    expect(shell).toHaveAttribute("data-house-state", "stale");
  });

  it("history inherits the theme", () => {
    const { container } = renderAt("/history");
    expect(container.querySelector("[data-theme]")).toHaveAttribute("data-theme", "signal");
  });
});
