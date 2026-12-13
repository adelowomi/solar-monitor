import { useQuery } from "@tanstack/react-query";
import { getApiV1AnalyticsBatteryHealthOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";

function volts(value: number | null | undefined): string {
  return value ? `${value.toFixed(2)} V` : "—";
}

export function BatteryHealthSection() {
  const query = useQuery({ ...getApiV1AnalyticsBatteryHealthOptions(), select: selectData });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;

  return (
    <div className={stack.stack}>
      <TileGrid>
        <StatTile label="Nominal capacity" value={`${data.nominalCapacityKwh.toFixed(1)} kWh`} />
        <StatTile
          label="Total cycles (eqv)"
          value={data.totalCyclesEquivalent.toFixed(1)}
          hint={`across ${String(data.daysObserved)} days`}
        />
        <StatTile label="This month" value={data.cyclesThisMonth.toFixed(2)} />
        <StatTile label="Cycles/day avg (30d)" value={data.cyclesPerDayAvg30.toFixed(2)} />
      </TileGrid>
      <SectionPanel title="Full-SOC voltage trend">
        <TileGrid>
          <StatTile label="Baseline avg" value={volts(data.baselineFullSocVoltageAvg)} hint="first 30 days" />
          <StatTile label="Last 30d avg" value={volts(data.currentFullSocVoltageAvg30)} />
          <StatTile
            label="Sag"
            value={data.voltageSagPercent == null ? "—" : `${data.voltageSagPercent.toFixed(2)}%`}
            hint="lower is healthier"
          />
        </TileGrid>
        <p className={stack.footnoteSpaced}>
          Voltage at a full pack is a proxy for cell degradation. Sustained drift over time is normal; a sudden drop
          is worth investigating.
        </p>
      </SectionPanel>
    </div>
  );
}
