import { useQuery } from "@tanstack/react-query";
import { getApiV1AnalyticsForecastOvernightOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./ForecastSection.module.css";

const VERDICT_HEADLINES: Record<string, string> = {
  comfortable: "You'll make it through the night.",
  tight: "It'll be tight tonight.",
  shortfall: "Expecting a shortfall.",
  insufficient_data: "Not enough overnight history yet.",
};

function signed(value: number, digits: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}`;
}

export function ForecastSection() {
  const query = useQuery({ ...getApiV1AnalyticsForecastOvernightOptions(), select: selectData });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;

  return (
    <div className={stack.stack}>
      <p className={styles.headline} data-verdict={data.verdict}>
        {VERDICT_HEADLINES[data.verdict]}
      </p>

      <TileGrid>
        <StatTile
          label="Battery now"
          value={`${data.batterySoc.toFixed(0)}%`}
          hint={`${data.availableBatteryKwh.toFixed(1)} kWh available`}
        />
        <StatTile label="Hours till sunrise" value={`${data.hoursTillSunrise.toFixed(1)} h`} />
        <StatTile
          label="Expected need"
          value={`${data.expectedRemainingNightKwh.toFixed(1)} kWh`}
          hint={`from ${String(data.overnightDaysSampled)} prior nights`}
        />
        <StatTile
          label="Margin"
          value={`${signed(data.marginKwh, 1)} kWh`}
          hint={`${signed(data.marginPercent, 0)}%`}
        />
      </TileGrid>

      <p className={stack.footnote}>
        Average overnight kWh last 7 nights: {data.avgOvernightKwhLast7.toFixed(1)} kWh · battery nominal:{" "}
        {data.batteryNominalKwh.toFixed(1)} kWh
      </p>
    </div>
  );
}
