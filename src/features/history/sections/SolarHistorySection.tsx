import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getApiV1DaysOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import {
  BAR_TOP_RADIUS,
  CHART_AXIS_COLOR,
  CHART_FONT_SIZE,
  CHART_GRID_COLOR,
  CHART_MARGIN,
  CHART_Y_AXIS_WIDTH,
  TOOLTIP_CURSOR,
  TOOLTIP_STYLE,
} from "../chartStyle";
import { CsvDownloadButton } from "../CsvDownloadButton";
import { useLastThirtyDays } from "../dateRange";
import { EmptyNotice } from "../EmptyNotice";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./SolarHistorySection.module.css";

const MONTH_DAY_START = 5;
const CHART_DECIMALS = 2;
const HOURS_PER_DAY = 24;

export function SolarHistorySection() {
  const range = useLastThirtyDays();
  const query = useQuery({ ...getApiV1DaysOptions({ query: range }), select: selectData });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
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
              <YAxis width={CHART_Y_AXIS_WIDTH} stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} unit=" kWh" />
              <Tooltip cursor={TOOLTIP_CURSOR} contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="solarKwh" fill="var(--page-chart-solar)" radius={BAR_TOP_RADIUS} />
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
              <YAxis width={CHART_Y_AXIS_WIDTH} stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} unit=" h" domain={[0, HOURS_PER_DAY]} />
              <Tooltip cursor={TOOLTIP_CURSOR} contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="gridHours" fill="var(--page-chart-grid)" radius={BAR_TOP_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionPanel>

      <CsvDownloadButton range={range} />
    </div>
  );
}
