import { useCallback } from "react";
import type { SunhouseClient } from "../../api/sunhouse";
import { usePolling } from "../../hooks/usePolling";

const SAMPLES_POLL_MS = 30_000;
const FORECAST_POLL_MS = 60_000;
const CONFIG_POLL_MS = 10 * 60_000;
const HISTORY_WINDOW_MS = 60 * 60_000;
const HISTORY_MAX_POINTS = 240;
// Used until configuration loads; matches the API default.
const DEFAULT_LOAD_STEP_KW = 0.3;

export type BatteryLoadClient = Pick<SunhouseClient, "listSamples" | "forecastOvernight" | "getConfiguration">;

/** Server data for the on-battery load view: the last hour of samples, the overnight forecast and the step threshold. */
export function useBatteryLoad(client: BatteryLoadClient) {
  const fetchSamples = useCallback(() => {
    const to = new Date();
    const from = new Date(to.getTime() - HISTORY_WINDOW_MS);
    return client.listSamples(from.toISOString(), to.toISOString(), HISTORY_MAX_POINTS);
  }, [client]);
  const fetchForecast = useCallback(() => client.forecastOvernight(), [client]);
  const fetchConfiguration = useCallback(() => client.getConfiguration(), [client]);

  const samples = usePolling(fetchSamples, SAMPLES_POLL_MS);
  const forecast = usePolling(fetchForecast, FORECAST_POLL_MS);
  const configuration = usePolling(fetchConfiguration, CONFIG_POLL_MS);

  return {
    samples: samples.data ?? [],
    forecast: forecast.data,
    loadStepThresholdKw: configuration.data?.loadAddedThresholdKw ?? DEFAULT_LOAD_STEP_KW,
    error: forecast.error ?? samples.error,
  };
}
