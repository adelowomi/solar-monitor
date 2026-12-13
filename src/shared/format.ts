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
