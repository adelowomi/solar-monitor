import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  getApiV1AnalyticsForecastOvernightOptions,
  getApiV1ConfigurationOptions,
  getApiV1CurrentOptions,
  getApiV1DaysOptions,
  getApiV1SamplesQueryKey,
} from "../../lib/api/@tanstack/react-query.gen";
import { getApiV1Samples } from "../../lib/api/sdk.gen";
import type {
  OvernightForecastDto,
  SamplePointDto,
} from "../../lib/api/types.gen";
import { selectData } from "../../shared/api/envelope";
import { deriveHouseState, gridUptimePercent, type HouseState } from "./houseState";
import { findLoadSteps, type LoadStep } from "./loadSteps";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const CURRENT_POLL_MS = 30 * SECOND_MS;
const SAMPLES_POLL_MS = 30 * SECOND_MS;
const FORECAST_POLL_MS = MINUTE_MS;
const CONFIGURATION_STALE_MS = 10 * MINUTE_MS;
const TODAY_SOLAR_POLL_MS = 5 * MINUTE_MS;
const WEEK_UPTIME_POLL_MS = 30 * MINUTE_MS;
// Staleness is time-based, so the screen must re-derive even when no data arrives.
const CLOCK_TICK_MS = 15 * SECOND_MS;

const RECENT_WINDOW_MS = 60 * MINUTE_MS;
const RECENT_MAX_POINTS = 240;
const TODAY_MAX_POINTS = 96;
const UPTIME_WINDOW_DAYS = 7;
// Used until configuration loads; matches the API default.
const DEFAULT_LOAD_STEP_KW = 0.3;

const NO_SAMPLES: SamplePointDto[] = [];

/** Figures from today's row of the days query; null until it has loaded. */
export interface TodayStats {
  usedKwh: number;
  gridOnHours: number;
}

export interface HouseData {
  state: HouseState;
  samples: SamplePointDto[];
  loadSteps: LoadStep[];
  forecast: OvernightForecastDto | null;
  todaySolar: SamplePointDto[];
  weekGridUptimePercent: number | null;
  today: TodayStats | null;
}

function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear())}-${month}-${day}`;
}

function startOfLocalDay(date: Date): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
}

function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, CLOCK_TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

/**
 * The window is computed inside the query function, not the key, so every
 * refetch asks for the latest window instead of the one from first render.
 */
function useSamplesWindow(options: {
  windowStart: (now: Date) => Date;
  maxPoints: number;
  keyDate?: string;
  refetchIntervalMs: number;
}): UseQueryResult<SamplePointDto[]> {
  const { windowStart, maxPoints, keyDate, refetchIntervalMs } = options;
  return useQuery({
    queryKey: [...getApiV1SamplesQueryKey({ query: { maxPoints } }), keyDate],
    queryFn: async ({ signal }) => {
      const windowEnd = new Date();
      const { data } = await getApiV1Samples({
        query: {
          from: windowStart(windowEnd).toISOString(),
          to: windowEnd.toISOString(),
          maxPoints,
        },
        signal,
        throwOnError: true,
      });
      return selectData(data);
    },
    refetchInterval: refetchIntervalMs,
  });
}

function recentWindowStart(now: Date): Date {
  return new Date(now.getTime() - RECENT_WINDOW_MS);
}

/** Everything the Now screen shows, polled and reduced to one house state. */
export function useHouseData(): HouseData {
  const now = useClock();

  const current = useQuery({
    ...getApiV1CurrentOptions(),
    select: selectData,
    refetchInterval: CURRENT_POLL_MS,
  });
  const forecastQuery = useQuery({
    ...getApiV1AnalyticsForecastOvernightOptions(),
    select: selectData,
    refetchInterval: FORECAST_POLL_MS,
  });
  const configurationQuery = useQuery({
    ...getApiV1ConfigurationOptions(),
    select: selectData,
    staleTime: CONFIGURATION_STALE_MS,
  });
  const recentSamples = useSamplesWindow({
    windowStart: recentWindowStart,
    maxPoints: RECENT_MAX_POINTS,
    refetchIntervalMs: SAMPLES_POLL_MS,
  });
  const today = formatLocalDate(now);
  const todaySolarQuery = useSamplesWindow({
    windowStart: startOfLocalDay,
    maxPoints: TODAY_MAX_POINTS,
    keyDate: today,
    refetchIntervalMs: TODAY_SOLAR_POLL_MS,
  });

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - (UPTIME_WINDOW_DAYS - 1));
  // Date strings, so the query key only changes when the local date does.
  const weekRange = { from: formatLocalDate(weekStart), to: today };
  const weekDays = useQuery({
    ...getApiV1DaysOptions({ query: weekRange }),
    select: selectData,
    refetchInterval: WEEK_UPTIME_POLL_MS,
  });

  const reading = current.data ?? null;
  // TanStack keeps the last data after a failed refetch; a budget from it would look calm.
  const forecast = forecastQuery.isError ? null : (forecastQuery.data ?? null);
  const configuration = configurationQuery.data ?? null;
  const samples = recentSamples.data ?? NO_SAMPLES;

  const state = deriveHouseState(
    {
      reading,
      readingFetchedAt: reading ? new Date(current.dataUpdatedAt) : null,
      isReadingFailing: current.isError,
      forecast,
      configuration,
    },
    now,
  );

  const loadSteps = useMemo(
    () => findLoadSteps(samples, configuration?.loadAddedThresholdKw ?? DEFAULT_LOAD_STEP_KW),
    [samples, configuration],
  );

  const todayRow = weekDays.data?.find((day) => day.date.startsWith(today));

  return {
    state,
    samples,
    loadSteps,
    forecast,
    todaySolar: todaySolarQuery.data ?? NO_SAMPLES,
    weekGridUptimePercent: weekDays.data ? gridUptimePercent(weekDays.data) : null,
    today: todayRow ? { usedKwh: todayRow.loadKwh, gridOnHours: todayRow.gridOnHours } : null,
  };
}
