import { useQuery } from "@tanstack/react-query";
import { getApiV1AnalyticsSavingsOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { useLastThirtyDays } from "../dateRange";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";

function naira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString()}`;
}

export function SavingsSection() {
  const range = useLastThirtyDays();
  const query = useQuery({ ...getApiV1AnalyticsSavingsOptions({ query: range }), select: selectData });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;

  return (
    <div className={stack.stack}>
      <TileGrid>
        <StatTile
          label="Grid bill saved (30d)"
          value={naira(data.gridBillSavedNgn)}
          hint={`${naira(data.dailyAverageGridBillSavedNgn)} / day avg`}
        />
        <StatTile
          label="Diesel-equivalent (30d)"
          value={naira(data.dieselEquivalentSavingsNgn)}
          hint="if this load came from a generator"
        />
      </TileGrid>

      <SectionPanel title="Energy that didn't come from the grid">
        <TileGrid>
          <StatTile label="Solar produced" value={`${data.solarKwh.toFixed(1)} kWh`} />
          <StatTile label="From battery" value={`${data.batteryDischargeKwh.toFixed(1)} kWh`} />
          <StatTile label="Self-consumed" value={`${data.selfConsumedKwh.toFixed(1)} kWh`} />
          <StatTile label="From grid" value={`${data.gridConsumedKwh.toFixed(1)} kWh`} />
        </TileGrid>
        <p className={stack.footnoteSpaced}>
          Tariff: ₦{data.gridTariffNgnPerKwh.toFixed(0)}/kWh grid, ₦{data.dieselTariffNgnPerKwh.toFixed(0)}/kWh
          diesel-equivalent. Edit via the API settings panel.
        </p>
      </SectionPanel>
    </div>
  );
}
