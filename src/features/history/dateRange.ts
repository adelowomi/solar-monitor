import { useMemo } from "react";

const WINDOW_DAYS = 30;

export interface DateRange {
  from: string;
  to: string;
}

export function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear())}-${month}-${day}`;
}

/** The 30 days ending today, both ends inclusive, in local dates. */
export function lastThirtyDaysRange(now: Date): DateRange {
  const start = new Date(now);
  start.setDate(now.getDate() - (WINDOW_DAYS - 1));
  return { from: formatLocalDate(start), to: formatLocalDate(now) };
}

/** Fixed for the life of the section, so the query keys stay stable while it is open. */
export function useLastThirtyDays(): DateRange {
  return useMemo(() => lastThirtyDaysRange(new Date()), []);
}
