import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import type * as RechartsModule from "recharts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getApiV1AnalyticsConsumptionQueryKey,
  getApiV1AnalyticsOutagesHeatmapQueryKey,
  getApiV1AnalyticsOutagesSummaryQueryKey,
} from "../../lib/api/@tanstack/react-query.gen";
import { client } from "../../lib/api/client.gen";
import type { ConsumptionDto, OutageHeatmapDto, OutageSummaryDto } from "../../lib/api/types.gen";
import { HistoryPage } from "./HistoryPage";
import { lastThirtyDaysRange } from "./dateRange";

const CHART_WIDTH = 400;
const CHART_HEIGHT = 100;
const HTTP_SERVER_ERROR = 500;
const HOURS_PER_DAY = 24;
const DAYS_PER_WEEK = 7;
const CONSUMPTION_WINDOW_DAYS = 30;
const FIXED_NOW = new Date("2026-12-13T12:00:00");

// jsdom has no layout, so the real container measures zero and warns.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof RechartsModule>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) => (
      <div>{cloneElement(children, { width: CHART_WIDTH, height: CHART_HEIGHT })}</div>
    ),
  };
});

const SECTION_NAMES = [
  "Consumption",
  "Solar history",
  "Savings",
  "Outages",
  "Battery health",
  "Overnight forecast",
  "Performance",
  "PV strings",
  "Records",
];

function renderHistory(initialPath: string, queryClient: QueryClient) {
  const router = createMemoryRouter([{ path: "/history", element: <HistoryPage /> }], {
    initialEntries: [initialPath],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
}

describe("HistoryPage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(FIXED_NOW);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    client.setConfig({ fetch: undefined });
  });

  it("every section is reachable", () => {
    renderHistory("/history", createTestQueryClient());
    expect(screen.getByRole("heading", { name: "History" })).toBeTruthy();
    const names = screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent);
    expect(names).toEqual(SECTION_NAMES);
    for (const name of SECTION_NAMES) {
      expect(screen.getByRole("radio", { name })).toBeTruthy();
    }
  });

  it("deep link opens a section", () => {
    const queryClient = createTestQueryClient();
    const range = lastThirtyDaysRange(new Date());
    const summary: OutageSummaryDto = {
      from: range.from,
      to: range.to,
      count: 4,
      totalDowntimeHours: 12.5,
      avgDurationMinutes: 90,
      longestMinutes: 240,
      shortestMinutes: 10,
      meanTimeBetweenOutagesHours: null,
      reliabilityPercent: 98.2,
      closedCount: 3,
      openCount: 1,
    };
    const heatmap: OutageHeatmapDto = {
      from: range.from,
      to: range.to,
      cells: Array.from({ length: DAYS_PER_WEEK }, () => Array.from({ length: HOURS_PER_DAY }, () => 0)),
      perHourTotals: [],
      perDayTotals: [],
    };
    queryClient.setQueryData(
      getApiV1AnalyticsOutagesSummaryQueryKey({ query: range }),
      { data: summary },
    );
    queryClient.setQueryData(
      getApiV1AnalyticsOutagesHeatmapQueryKey({ query: range }),
      { data: heatmap },
    );
    renderHistory("/history?section=outages", queryClient);
    expect(screen.getByRole("heading", { name: /When outages start/ })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Outages" }).checked).toBe(true);
  });

  it("explains how today's load is split by source", () => {
    const queryClient = createTestQueryClient();
    const consumption: ConsumptionDto = {
      today: {
        date: "2026-12-13",
        loadKwhSoFar: 6,
        elapsedHours: 12,
        projectedDayLoadKwh: 12,
        fromSolarKwh: 3,
        fromBatteryKwh: 2,
        fromGridKwh: 1,
        currentLoadKw: 0.5,
      },
      daysReturned: 0,
      totalLoadKwh: 0,
      avgDailyLoadKwh: 0,
      avg7DayLoadKwh: 0,
      avg30DayLoadKwh: 0,
      days: [],
    };
    queryClient.setQueryData(getApiV1AnalyticsConsumptionQueryKey({ query: { days: CONSUMPTION_WINDOW_DAYS } }), {
      data: consumption,
    });
    renderHistory("/history", queryClient);
    expect(screen.getByText("Split minute by minute: solar first, then battery, then grid.")).toBeTruthy();
  });

  it("keeps the chosen section in the URL", () => {
    const router = renderHistory("/history", createTestQueryClient());
    fireEvent.click(screen.getByRole("radio", { name: "Savings" }));
    expect(router.state.location.search).toBe("?section=savings");
  });

  it("errors are shown, not swallowed", async () => {
    client.setConfig({
      baseUrl: "https://api.test",
      fetch: () =>
        Promise.resolve(
          new Response(JSON.stringify({ error: { code: "boom", message: "Records are unavailable" } }), {
            status: HTTP_SERVER_ERROR,
            headers: { "Content-Type": "application/json" },
          }),
        ),
    });
    vi.useRealTimers();
    renderHistory("/history?section=records", createTestQueryClient());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Records are unavailable");
  });
});
