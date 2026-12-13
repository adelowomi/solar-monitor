import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiV1AnalyticsForecastOvernightQueryKey } from "../../lib/api/@tanstack/react-query.gen";
import { client } from "../../lib/api/client.gen";
import type { CurrentReadingDto, OvernightForecastDto } from "../../lib/api/types.gen";
import { useHouseData } from "./useHouseData";

const HTTP_OK = 200;
const HTTP_SERVER_ERROR = 500;

function freshReading(): CurrentReadingDto {
  return {
    takenAt: new Date().toISOString(),
    ageSeconds: 5,
    generationPowerKw: 0,
    pv1PowerKw: 0,
    pv2PowerKw: 0,
    pvGeneratedEnergyOfDayKwh: 3.5,
    batterySoc: 60,
    batteryPowerKw: -0.5,
    batteryVoltage: 52.1,
    batteryDischargeOfDayKwh: 0,
    batteryChargingOfDayKwh: 0,
    acInputVoltage: 0,
    acInputFrequency: 0,
    acInputPowerKw: 0,
    gridOn: false,
    consumedEnergyFromGridOfDayKwh: 0,
    totalActivePowerKw: 0.5,
    loadPercentage: 10,
    loadConsumedEnergyOfDayKwh: 0,
    maxHeatSinkTempC: 40,
    faultId: 0,
  };
}

function freshForecast(): OvernightForecastDto {
  return {
    asOfUtc: new Date().toISOString(),
    batterySoc: 60,
    batteryNominalKwh: 10,
    availableBatteryKwh: 5,
    hoursTillSunrise: 10,
    avgOvernightKwhLast7: 4,
    overnightDaysSampled: 7,
    expectedRemainingNightKwh: 4,
    willSurvive: true,
    marginKwh: 1,
    marginPercent: 20,
    verdict: "ok",
  };
}

function envelope(data: unknown): Response {
  return Response.json({ success: true, message: "ok", data, statusCode: HTTP_OK });
}

/** A fake API whose forecast endpoint starts failing when asked to. */
function installServer(): { failForecast: () => void } {
  let isForecastFailing = false;
  client.setConfig({
    baseUrl: "https://api.test",
    fetch: (resource: RequestInfo | URL) => {
      const path = new URL(new Request(resource).url).pathname;
      if (path === "/api/v1/current") return Promise.resolve(envelope(freshReading()));
      if (path === "/api/v1/analytics/forecast/overnight") {
        return Promise.resolve(
          isForecastFailing
            ? Response.json({ success: false, message: "down" }, { status: HTTP_SERVER_ERROR })
            : envelope(freshForecast()),
        );
      }
      if (path === "/api/v1/configuration") return Promise.resolve(Response.json({}, { status: HTTP_SERVER_ERROR }));
      return Promise.resolve(envelope([]));
    },
  });
  return {
    failForecast: () => {
      isForecastFailing = true;
    },
  };
}

describe("useHouseData", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("drops the sunrise budget when the forecast refetch fails", async () => {
    const server = installServer();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useHouseData(), { wrapper });

    await waitFor(() => {
      const { state } = result.current;
      expect(state.kind === "battery_ok" ? state.budget.kind : state.kind).toBe("within");
    });

    server.failForecast();
    await queryClient.refetchQueries({ queryKey: getApiV1AnalyticsForecastOvernightQueryKey() });

    await waitFor(() => {
      const { state } = result.current;
      expect(state.kind === "battery_ok" ? state.budget : state.kind).toEqual({ kind: "unknown" });
    });
    expect(result.current.forecast).toBeNull();
  });
});
