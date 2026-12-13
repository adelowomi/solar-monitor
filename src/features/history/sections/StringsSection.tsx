import { useQuery } from "@tanstack/react-query";
import { getApiV1AnalyticsStringsAnomaliesOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { useLastThirtyDays } from "../dateRange";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./StringsSection.module.css";

const PERCENT = 100;

function percentOfRatio(ratio: number | null | undefined): string {
  return `${((ratio ?? 0) * PERCENT).toFixed(1)}%`;
}

export function StringsSection() {
  const range = useLastThirtyDays();
  const query = useQuery({
    ...getApiV1AnalyticsStringsAnomaliesOptions({ query: range }),
    select: selectData,
  });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;
  const anomalyCount = data.anomalies.length;

  return (
    <div className={stack.stack}>
      <TileGrid>
        <StatTile label="Window mean ratio" value={percentOfRatio(data.windowMean)} hint="PV1 / (PV1+PV2)" />
        <StatTile label="Threshold" value={`±${String(data.thresholdPercent)}%`} />
        <StatTile label="Days used" value={String(data.windowDaysUsed)} />
      </TileGrid>

      {anomalyCount === 0 ? (
        <SectionPanel title="Anomalies in the last 30 days">
          <p className={styles.balanced}>
            No deviations beyond {data.thresholdPercent}% — both strings look balanced.
          </p>
        </SectionPanel>
      ) : (
        <SectionPanel title={`${String(anomalyCount)} anomalous day${anomalyCount === 1 ? "" : "s"}`}>
          <div className={styles.scroller}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Day ratio</th>
                  <th scope="col">Mean</th>
                  <th scope="col">Drift</th>
                  <th scope="col">PV1 kWh</th>
                  <th scope="col">PV2 kWh</th>
                </tr>
              </thead>
              <tbody>
                {data.anomalies.map((anomaly) => {
                  const drift = anomaly.deviationPercent;
                  return (
                    <tr key={anomaly.date}>
                      <th scope="row">{anomaly.date}</th>
                      <td>{percentOfRatio(anomaly.pv1Pv2RatioAvg)}</td>
                      <td className={styles.muted}>{percentOfRatio(anomaly.ratioRollingMean)}</td>
                      <td className={drift > 0 ? styles.driftUp : styles.driftDown}>
                        {drift > 0 ? "+" : ""}
                        {drift.toFixed(1)}%
                      </td>
                      <td>{anomaly.pv1KwhOfDay.toFixed(1)}</td>
                      <td>{anomaly.pv2KwhOfDay.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionPanel>
      )}
    </div>
  );
}
