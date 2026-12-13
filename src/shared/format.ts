export function fmtKw(value: number | null | undefined): string {
  if (value == null || isNaN(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1) return `${value.toFixed(2)} kW`;
  return `${(value * 1000).toFixed(0)} W`;
}

export function fmtKwh(value: number | null | undefined): string {
  if (value == null || isNaN(value)) return "—";
  return `${value.toFixed(1)} kWh`;
}

export function fmtRelativeTime(date: Date): string {
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${String(seconds)}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${String(minutes)}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${String(hours)}h ago`;
}

export function splitUnit(formatted: string): [string, string] {
  const parts = formatted.split(" ");
  return [parts[0] ?? "", parts.slice(1).join(" ")];
}

/** Always kW with two decimals, for amounts people compare to a budget ("About 0.50 kW"). */
export function fmtKwFixed(value: number): string {
  return `${value.toFixed(2)} kW`;
}

// h23 so midnight reads 00:10, not 24:10.
const clockFormat = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Local time as HH:MM, or a dash for an invalid date (Intl throws on those). */
export function fmtClock(date: Date): string {
  if (Number.isNaN(date.getTime())) return "—";
  return clockFormat.format(date);
}
