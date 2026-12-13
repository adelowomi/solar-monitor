import { useId } from "react";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SamplePointDto } from "../../lib/api/types.gen";
import { fmtClock, fmtKw } from "../../shared/format";
import styles from "./LoadChart.module.css";
import { AREA_CHART_MARGIN } from "./chartMargin";

const MIN_POINTS = 2;
const MIN_TICK_GAP_PX = 40;
const BUDGET_DASH = "4 4";
const FILL_TOP_OPACITY = 0.4;
const LINE_WIDTH = 1.5;
const AXIS_FONT_SIZE = 10;
const TOOLTIP_RADIUS = 12;

interface LoadChartProps {
  samples: SamplePointDto[];
  budgetKw: number | null;
  /** signal: ink on the state colour. control: violet on the dark panel. */
  tone: "signal" | "control";
}

export function LoadChart({ samples, budgetKw, tone }: LoadChartProps) {
  const gradientId = `loadFill${useId().replaceAll(":", "")}`;
  const points = samples
    .map((sample) => ({ at: new Date(sample.takenAt).getTime(), loadKw: sample.totalActivePowerKw }))
    .sort((left, right) => left.at - right.at);

  if (points.length < MIN_POINTS) {
    return <p className={styles.empty} data-tone={tone}>Building up the last hour of load…</p>;
  }

  return (
    <div className={styles.chart} data-tone={tone} role="img" aria-label="House load over the last hour">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={AREA_CHART_MARGIN}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-line)" stopOpacity={FILL_TOP_OPACITY} />
              <stop offset="100%" stopColor="var(--chart-line)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="at"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(timestamp: number) => fmtClock(new Date(timestamp))}
            tick={{ fill: "var(--chart-axis)", fontSize: AXIS_FONT_SIZE }}
            axisLine={false}
            tickLine={false}
            minTickGap={MIN_TICK_GAP_PX}
          />
          <YAxis hide domain={[0, "auto"]} />
          <Tooltip
            contentStyle={{
              background: "var(--chart-tooltip-bg)",
              color: "var(--chart-tooltip-ink)",
              border: "1px solid var(--chart-tooltip-border)",
              borderRadius: TOOLTIP_RADIUS,
            }}
            labelFormatter={(timestamp) => fmtClock(new Date(Number(timestamp)))}
            formatter={(value) => [fmtKw(Number(value)), "Load"]}
          />
          {budgetKw !== null ? (
            <ReferenceLine
              y={budgetKw}
              stroke="var(--chart-budget)"
              strokeDasharray={BUDGET_DASH}
              ifOverflow="extendDomain"
            />
          ) : null}
          <Area
            type="stepAfter"
            dataKey="loadKw"
            stroke="var(--chart-line)"
            strokeWidth={LINE_WIDTH}
            fill={`url(#${gradientId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
