import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { SamplePointDto } from "../../../lib/api/types.gen";
import { fmtClock, fmtKwh } from "../../../shared/format";
import { SignalCard } from "./SignalCard";
import styles from "./SunTodayCard.module.css";
import { AREA_CHART_MARGIN } from "../chartMargin";

const MIN_POINTS = 2;
const MIN_TICK_GAP_PX = 50;
const FILL_OPACITY = 0.12;
const LINE_WIDTH = 1.5;
const AXIS_FONT_SIZE = 10;

interface SunTodayCardProps {
  todaySolar: SamplePointDto[];
  todaySolarKwh: number;
}

export function SunTodayCard({ todaySolar, todaySolarKwh }: SunTodayCardProps) {
  const points = todaySolar
    .map((sample) => ({ at: new Date(sample.takenAt).getTime(), solarKw: sample.generationPowerKw }))
    .sort((left, right) => left.at - right.at);

  return (
    <SignalCard title="Sun today" note={fmtKwh(todaySolarKwh)}>
      {points.length < MIN_POINTS ? (
        <p className={styles.empty}>No sun recorded yet today.</p>
      ) : (
        <div className={styles.chart} role="img" aria-label="Solar power so far today">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={AREA_CHART_MARGIN}>
              <XAxis
                dataKey="at"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(timestamp: number) => fmtClock(new Date(timestamp))}
                tick={{ fill: "var(--signal-text)", fontSize: AXIS_FONT_SIZE }}
                axisLine={false}
                tickLine={false}
                minTickGap={MIN_TICK_GAP_PX}
              />
              <YAxis hide domain={[0, "auto"]} />
              <Area
                type="monotone"
                dataKey="solarKw"
                stroke="var(--signal-text)"
                strokeWidth={LINE_WIDTH}
                fill="var(--signal-text)"
                fillOpacity={FILL_OPACITY}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </SignalCard>
  );
}
