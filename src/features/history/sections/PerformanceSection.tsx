import { useQuery } from "@tanstack/react-query";
import { getApiV1AnalyticsPerformanceByDateOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { formatLocalDate } from "../dateRange";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./PerformanceSection.module.css";

const HEALTHY_RATIO = 0.75;
const OK_RATIO = 0.6;

function ratioTone(ratio: number): "healthy" | "ok" | "investigate" {
  if (ratio >= HEALTHY_RATIO) return "healthy";
  if (ratio >= OK_RATIO) return "ok";
  return "investigate";
}

export function PerformanceSection() {
  const today = formatLocalDate(new Date());
  const query = useQuery({
    ...getApiV1AnalyticsPerformanceByDateOptions({ path: { date: today } }),
    select: selectData,
  });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;
  const ratio = data.performanceRatio;

  return (
    <div className={stack.stack}>
      <div className={styles.gauge} data-tone={ratioTone(ratio)}>
        <div className={styles.caption}>Performance ratio · {data.date}</div>
        <div className={styles.ratio}>{ratio.toFixed(2)}</div>
        <div className={styles.caption}>≥ 0.75 healthy · 0.6–0.75 OK · &lt; 0.6 investigate</div>
      </div>

      <TileGrid>
        <StatTile label="Actual today" value={`${data.solarKwh.toFixed(1)} kWh`} />
        <StatTile
          label="Theoretical"
          value={`${data.theoreticalKwh.toFixed(1)} kWh`}
          hint={`${String(data.installedCapacityKwp)} kWp × ${String(data.assumedSunHoursPerDay)}h sun`}
        />
        <StatTile label="Capacity" value={`${String(data.installedCapacityKwp)} kWp`} />
      </TileGrid>
    </div>
  );
}
