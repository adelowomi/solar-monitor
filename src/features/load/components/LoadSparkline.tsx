import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SamplePointDto } from "../../../api/sunhouse";
import { fmtKw } from "../../../shared/format";

interface LoadSparklineProps {
  samples: SamplePointDto[];
  budgetKw: number | null;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

export function LoadSparkline({ samples, budgetKw }: LoadSparklineProps) {
  const points = samples
    .map((sample) => ({ at: new Date(sample.takenAt).getTime(), loadKw: sample.totalActivePowerKw }))
    .sort((left, right) => left.at - right.at);

  if (points.length < 2) {
    return <p className="text-xs text-slate-500">Building up the last hour of load…</p>;
  }

  return (
    <div className="h-24" role="img" aria-label="House load over the last hour">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="loadFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="at"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(at: number) => timeFormat.format(at)}
            tick={{ fill: "#64748b", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis hide domain={[0, "auto"]} />
          <Tooltip
            contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
            labelFormatter={(at) => timeFormat.format(Number(at))}
            formatter={(value) => [fmtKw(Number(value)), "Load"]}
          />
          {budgetKw !== null && (
            <ReferenceLine y={budgetKw} stroke="#34d399" strokeDasharray="4 4" ifOverflow="extendDomain" />
          )}
          <Area type="stepAfter" dataKey="loadKw" stroke="#a78bfa" strokeWidth={1.5} fill="url(#loadFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
