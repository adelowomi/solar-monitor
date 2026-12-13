import { useQuery } from "@tanstack/react-query";
import {
  getApiV1AnalyticsOutagesHeatmapOptions,
  getApiV1AnalyticsOutagesSummaryOptions,
} from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { useLastThirtyDays } from "../dateRange";
import { EmptyNotice } from "../EmptyNotice";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./OutagesSection.module.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS_PER_DAY = 24;
const HOUR_LABEL_STEP = 3;
const HEAT_LEVELS = 4;

/** 0 means no outages; 1 to 4 scale with the busiest cell of the window. */
function heatLevel(count: number, busiestCount: number): number {
  if (count === 0 || busiestCount === 0) return 0;
  return Math.ceil((count / busiestCount) * HEAT_LEVELS);
}

function describeCell(weekday: string, hour: number, count: number): string {
  return `${weekday} ${String(hour)}:00: ${String(count)} outage${count === 1 ? "" : "s"}`;
}

export function OutagesSection() {
  const range = useLastThirtyDays();
  const summaryQuery = useQuery({
    ...getApiV1AnalyticsOutagesSummaryOptions({ query: range }),
    select: selectData,
  });
  const heatmapQuery = useQuery({
    ...getApiV1AnalyticsOutagesHeatmapOptions({ query: range }),
    select: selectData,
  });
  if (summaryQuery.isPending || heatmapQuery.isPending) return <LoadingNotice />;
  if (summaryQuery.isError) return <ErrorNotice message={describeLoadError(summaryQuery.error)} />;
  if (heatmapQuery.isError) return <ErrorNotice message={describeLoadError(heatmapQuery.error)} />;
  const summary = summaryQuery.data;
  const heatmap = heatmapQuery.data;
  if (heatmap.cells.length === 0) return <EmptyNotice />;
  const busiestCount = heatmap.cells.flat().reduce((busiest, count) => Math.max(busiest, count), 0);

  return (
    <div className={stack.stack}>
      <TileGrid>
        <StatTile label="Outages (30d)" value={String(summary.count)} hint={`${String(summary.openCount)} ongoing`} />
        <StatTile
          label="Reliability"
          value={`${summary.reliabilityPercent.toFixed(1)}%`}
          hint="grid uptime in window"
        />
        <StatTile
          label="Avg duration"
          value={`${summary.avgDurationMinutes.toFixed(0)} min`}
          hint={`longest ${summary.longestMinutes.toFixed(0)} min`}
        />
        <StatTile
          label="MTBO"
          value={
            summary.meanTimeBetweenOutagesHours == null
              ? "—"
              : `${summary.meanTimeBetweenOutagesHours.toFixed(1)} h`
          }
          hint="mean time between outages"
        />
      </TileGrid>

      <SectionPanel title="When outages start (local time)">
        <div className={styles.scroller}>
          <table className={styles.heatmap}>
            <thead>
              <tr>
                <th scope="col">
                  <span className={styles.visuallyHidden}>Day</span>
                </th>
                {Array.from({ length: HOURS_PER_DAY }, (_, hour) => (
                  <th key={hour} scope="col" className={styles.hourLabel}>
                    {hour % HOUR_LABEL_STEP === 0 ? hour : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WEEKDAYS.map((weekday, dayIndex) => (
                <tr key={weekday}>
                  <th scope="row" className={styles.dayLabel}>
                    {weekday}
                  </th>
                  {(heatmap.cells[dayIndex] ?? []).map((count, hour) => (
                    <td key={hour} className={styles.cellSlot}>
                      <div
                        className={styles.cell}
                        data-level={heatLevel(count, busiestCount)}
                        title={describeCell(weekday, hour, count)}
                      >
                        {count > 0 ? count : ""}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionPanel>

      <p className={stack.footnote}>
        Window: {summary.from} → {summary.to} · {summary.totalDowntimeHours.toFixed(1)} h total downtime
      </p>
    </div>
  );
}
