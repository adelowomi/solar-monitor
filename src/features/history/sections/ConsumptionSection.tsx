import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getApiV1AnalyticsConsumptionOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import {
  BAR_TOP_RADIUS,
  CHART_AXIS_COLOR,
  CHART_FONT_SIZE,
  CHART_GRID_COLOR,
  CHART_MARGIN,
  STACK_SEPARATOR_WIDTH,
  CHART_Y_AXIS_WIDTH,
  TOOLTIP_CURSOR,
  TOOLTIP_STYLE,
} from "../chartStyle";
import { EmptyNotice } from "../EmptyNotice";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import { SectionPanel } from "../SectionPanel";
import stack from "../SectionStack.module.css";
import { StatTile } from "../StatTile";
import { TileGrid } from "../TileGrid";
import styles from "./ConsumptionSection.module.css";

const WINDOW_DAYS = 30;
const MONTH_DAY_START = 5;
const CHART_DECIMALS = 2;

export function ConsumptionSection() {
  const query = useQuery({
    ...getApiV1AnalyticsConsumptionOptions({ query: { days: WINDOW_DAYS } }),
    select: selectData,
  });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;

  const chart = data.days.map((day) => ({
    label: day.date.slice(MONTH_DAY_START),
    fromSolar: Number(day.fromSolarKwh.toFixed(CHART_DECIMALS)),
    fromBattery: Number(day.fromBatteryKwh.toFixed(CHART_DECIMALS)),
    fromGrid: Number(day.fromGridKwh.toFixed(CHART_DECIMALS)),
  }));
  if (chart.length === 0 && !data.today) return <EmptyNotice />;
  const today = data.today;

  return (
    <div className={stack.stack}>
      {today ? (
        <TileGrid>
          <StatTile
            label="Today so far"
            value={`${today.loadKwhSoFar.toFixed(1)} kWh`}
            hint={`${today.currentLoadKw.toFixed(2)} kW right now`}
          />
          <StatTile
            label="Projected today"
            value={`${today.projectedDayLoadKwh.toFixed(1)} kWh`}
            hint={`from ${today.elapsedHours.toFixed(1)}h elapsed`}
          />
          <StatTile label="7-day avg" value={`${data.avg7DayLoadKwh.toFixed(1)} kWh`} />
          <StatTile label="30-day avg" value={`${data.avg30DayLoadKwh.toFixed(1)} kWh`} />
        </TileGrid>
      ) : null}

      {today ? (
        <SectionPanel title="Today by source">
          <TileGrid>
            <StatTile label="From solar" value={`${today.fromSolarKwh.toFixed(1)} kWh`} />
            <StatTile label="From battery" value={`${today.fromBatteryKwh.toFixed(1)} kWh`} />
            <StatTile label="From grid" value={`${today.fromGridKwh.toFixed(1)} kWh`} />
          </TileGrid>
          <p className={stack.footnoteSpaced}>Split minute by minute: solar first, then battery, then grid.</p>
        </SectionPanel>
      ) : null}

      <SectionPanel title="Last 30 days: load by source">
        <div className={styles.chart}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={CHART_MARGIN}>
              <CartesianGrid stroke={CHART_GRID_COLOR} vertical={false} />
              <XAxis dataKey="label" stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} />
              <YAxis width={CHART_Y_AXIS_WIDTH} stroke={CHART_AXIS_COLOR} fontSize={CHART_FONT_SIZE} unit=" kWh" />
              <Tooltip cursor={TOOLTIP_CURSOR} contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="fromSolar" stackId="load" fill="var(--page-chart-solar)" stroke="var(--page-card)" strokeWidth={STACK_SEPARATOR_WIDTH} />
              <Bar dataKey="fromBattery" stackId="load" fill="var(--page-chart-battery)" stroke="var(--page-card)" strokeWidth={STACK_SEPARATOR_WIDTH} />
              <Bar dataKey="fromGrid" stackId="load" fill="var(--page-chart-grid)" stroke="var(--page-card)" strokeWidth={STACK_SEPARATOR_WIDTH} radius={BAR_TOP_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ul className={styles.legend}>
          <li className={styles.solar}>Solar</li>
          <li className={styles.battery}>Battery</li>
          <li className={styles.grid}>Grid</li>
        </ul>
      </SectionPanel>

      {data.peakDay ? (
        <p className={stack.footnote}>
          Peak day: <strong>{data.peakDay.date}</strong> · {data.peakDay.loadKwh.toFixed(1)} kWh
        </p>
      ) : null}
    </div>
  );
}
