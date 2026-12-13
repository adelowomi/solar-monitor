import type { SamplePointDto } from "../../lib/api/types.gen";

// Matches the API's tolerance: decimal kW readings make 0.7 - 0.4 land under 0.3.
const ONE_WATT_KW = 0.001;

export interface LoadStep {
  at: Date;
  fromKw: number;
  toKw: number;
}

/**
 * Step-ups in house load between consecutive off-grid samples, newest first.
 * Mirrors the API's load_added rule so the list agrees with the alerts
 * people receive, minus the alert cooldown.
 */
export function findLoadSteps(samples: SamplePointDto[], thresholdKw: number): LoadStep[] {
  const ordered = [...samples].sort((left, right) => left.takenAt.localeCompare(right.takenAt));
  const steps: LoadStep[] = [];
  for (let i = 1; i < ordered.length; i++) {
    const previous = ordered[i - 1];
    const current = ordered[i];
    if (!previous || !current) continue;
    if (previous.gridOn || current.gridOn) continue;
    if (current.totalActivePowerKw - previous.totalActivePowerKw < thresholdKw - ONE_WATT_KW) continue;
    steps.push({
      at: new Date(current.takenAt),
      fromKw: previous.totalActivePowerKw,
      toKw: current.totalActivePowerKw,
    });
  }
  return steps.reverse();
}
