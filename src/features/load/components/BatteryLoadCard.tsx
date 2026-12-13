import { Home, TrendingUp } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { StatusPill } from "../../../components/ui/StatusPill";
import { fmtKw, splitUnit } from "../../../shared/format";
import { computeLoadRunway, type LoadBudget } from "../loadRunway";
import { findLoadSteps } from "../loadSteps";
import { useBatteryLoad, type BatteryLoadClient } from "../useBatteryLoad";
import { LoadSparkline } from "./LoadSparkline";

const RECENT_STEPS_SHOWN = 4;

interface BatteryLoadCardProps {
  client: BatteryLoadClient;
  loadKw: number;
  solarKw: number;
  batteryPowerKw: number;
  loadPercentage: number;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

function BudgetLine({ budget }: { budget: LoadBudget }) {
  switch (budget.kind) {
    case "solar_helping":
      return <p className="text-sm text-slate-400">Solar is covering part of the load right now.</p>;
    case "within":
      return (
        <p className="text-sm text-emerald-300">
          On track for sunrise ({timeFormat.format(budget.sunriseAt)}). Room for {fmtKw(budget.headroomKw)} more.
        </p>
      );
    case "over":
      return (
        <p className="text-sm text-red-300 font-medium">
          Shed {fmtKw(budget.shedKw)} to reach sunrise ({timeFormat.format(budget.sunriseAt)}). Keep under{" "}
          {fmtKw(budget.budgetKw)}.
        </p>
      );
  }
}

/** Shown while the grid is down: what the house is drawing and whether the battery will last the night. */
export function BatteryLoadCard({ client, loadKw, solarKw, batteryPowerKw, loadPercentage }: BatteryLoadCardProps) {
  const { samples, forecast, loadStepThresholdKw, error } = useBatteryLoad(client);
  const [loadNumber, loadUnit] = splitUnit(fmtKw(loadKw));

  const runway = forecast ? computeLoadRunway({ forecast, batteryPowerKw, loadKw, solarKw }, new Date()) : null;
  const budgetKw = runway && runway.budget.kind !== "solar_helping" ? runway.budget.budgetKw : null;
  const steps = findLoadSteps(samples, loadStepThresholdKw).slice(0, RECENT_STEPS_SHOWN);
  const isOverBudget = runway?.budget.kind === "over";

  return (
    <Card className={`mb-6 ${isOverBudget ? "border-red-500/40" : ""}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-violet-300">
          <Home className="w-4 h-4" />
          <span className="text-sm font-medium">On battery: your house is using</span>
        </div>
        <StatusPill tone={isOverBudget ? "bad" : "neutral"}>{loadPercentage}% of inverter</StatusPill>
      </div>

      <div className="flex items-baseline justify-between gap-4 mb-3">
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-light tabular-nums font-display">{loadNumber}</span>
          <span className="text-slate-500">{loadUnit}</span>
        </div>
        {runway?.hoursLeft != null && (
          <span className="text-sm text-slate-300 tabular-nums">~{runway.hoursLeft.toFixed(1)} h left at this rate</span>
        )}
      </div>

      {runway ? (
        <BudgetLine budget={runway.budget} />
      ) : (
        <p className="text-sm text-slate-500">{error ?? "Working out how long the battery will last…"}</p>
      )}

      <div className="mt-4">
        <LoadSparkline samples={samples} budgetKw={budgetKw} />
      </div>

      {steps.length > 0 && (
        <ul className="mt-4 space-y-1" aria-label="Recent load increases">
          {steps.map((step) => (
            <li key={step.at.toISOString()} className="flex items-center gap-2 text-xs text-slate-400">
              <TrendingUp className="w-3.5 h-3.5 text-amber-300" />
              <span className="tabular-nums">{timeFormat.format(step.at)}</span>
              <span>
                +{fmtKw(step.toKw - step.fromKw)} (to {fmtKw(step.toKw)})
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
