import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getApiV1DaysOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { client } from "../../../lib/api/client.gen";
import { selectData } from "../../../shared/api/envelope";
import {
  BAR_TOP_RADIUS,
  CHART_AXIS_COLOR,
  CHART_FONT_SIZE,
  CHART_GRID_COLOR,
  CHART_MARGIN,
  TOOLTIP_CURSOR,
  TOOLTIP_STYLE,
} from "../chartStyle";
import { useLastThirtyDays } from "../dateRange";
import { EmptyNotice, ErrorNotice, LoadingNotice } from "../Notice";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./SolarHistorySection.module.css";

const MONTH_DAY_START = 5;
const CHART_DECIMALS = 2;
const HOURS_PER_DAY = 24;

/**
 * The CSV is a plain browser download, so it carries no API key header.
 * That matches the legacy Insights panel.
 */
function exportDaysCsvUrl(range: { from: string; to: string }): string {
  const baseUrl = (client.getConfig().baseUrl ?? "").replace(/\/$/, "");
  return `${baseUrl}/api/v1/export/days.csv?from=${range.from}&to=${range.to}`;
}

export function SolarHistorySection() {
  const range = useLastThirtyDays();
  const query = useQuery({ ...getApiV1DaysOptions({ query: range }), select: selectData });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice error={query.error} />;
  const days = query.data;
  if (days.length === 0) return <EmptyNotice />;

  const chart = days.map((day) => ({
    label: day.date.slice(MONTH_DAY_START),
    solarKwh: Number(day.solarKwh.toFixed(CHART_DECIMALS)),
    gridHours: Number(day.gridOnHours.toFixed(CHART_DECIMALS)),
  }));
  const totalSolar = days.reduce((sum, day) => sum + day.solarKwh, 0);
  const totalGrid = days.reduce((sum, day) => sum + day.gridOnHours, 0);

  return (
    <div className={stack.stack}>
      <TileGrid>
        <StatTile
          label="Solar"
          value={`${totalSolar.toFixed(1)} kWh`}
          hint={`${(totalSolar / days.length).toFixed(1)} kWh/day avg`}
        />
        <StatTile
          label="Grid uptime"
          value={`${totalGrid.toFixed(0)} h`}
          hint={`${(totalGrid / days.length).toFixed(1)} h/day avg`}
        />
        <StatTile label="Days" value={String(days.length)} hint="with data" />
      </TileGrid>

      <SectionPanel title="Daily solar generation">
        <div className={styles.chart}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={CHART_MARGIN}>
              <CartesianGrid stroke={CHART_GRID_COLOR} vertical={false} />
              <XAxis dataKey="label" stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} />
              <YAxis stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} unit=" kWh" />
              <Tooltip cursor={TOOLTIP_CURSOR} contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="solarKwh" fill="var(--control-solar)" radius={BAR_TOP_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionPanel>

      <SectionPanel title="Daily grid uptime">
        <div className={styles.chart}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={CHART_MARGIN}>
              <CartesianGrid stroke={CHART_GRID_COLOR} vertical={false} />
              <XAxis dataKey="label" stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} />
              <YAxis stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} unit=" h" domain={[0, HOURS_PER_DAY]} />
              <Tooltip cursor={TOOLTIP_CURSOR} contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="gridHours" fill="var(--control-grid)" radius={BAR_TOP_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionPanel>

      <a className={styles.export} href={exportDaysCsvUrl(range)} target="_blank" rel="noopener noreferrer">
        <Download size={14} aria-hidden="true" /> Export CSV
      </a>
    </div>
  );
}
