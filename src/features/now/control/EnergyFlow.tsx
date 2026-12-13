import { fmtKw } from "../../../shared/format";
import type { HouseReading } from "../houseState";
import { GRID_PRESENT_VOLTS, SOLAR_PRODUCING_KW } from "./batteryDirection";
import styles from "./EnergyFlow.module.css";
import { deriveFlows, type EnergyFlowPath } from "./flows";

/** grid: the grid feeds the house. battery: running on battery. shed: on battery and over budget. */
export type FlowMode = "grid" | "battery" | "shed";

interface EnergyFlowProps {
  reading: HouseReading;
  mode: FlowMode;
}

type NodeName = "solar" | "grid" | "battery" | "house";

interface FlowNode {
  name: NodeName;
  label: string;
  value: string;
  isActive: boolean;
}

const NODE_RADIUS = 30;
/** How far each line bows sideways, so crossing paths stay readable. */
const BOW_PX = 26;
const ARROW_GAP_PX = 6;
/** Labels sit this far along the curve, near the arrowhead. */
const LABEL_SHARE = 0.7;
const LABEL_OFFSET_PX = 14;

const POSITIONS: Record<NodeName, { x: number; y: number }> = {
  solar: { x: 190, y: 62 },
  grid: { x: 52, y: 180 },
  house: { x: 328, y: 180 },
  battery: { x: 190, y: 300 },
};

const NODE_ORDER: NodeName[] = ["solar", "grid", "house", "battery"];
const ARROW_SOURCES: EnergyFlowPath["from"][] = ["solar", "grid", "battery"];

/** Every route energy can take, drawn dim when nothing flows along it. */
const ALL_ROUTES: Pick<EnergyFlowPath, "from" | "to">[] = [
  { from: "solar", to: "house" },
  { from: "solar", to: "battery" },
  { from: "grid", to: "house" },
  { from: "grid", to: "battery" },
  { from: "battery", to: "house" },
];

function buildNodes(reading: HouseReading, isGridUp: boolean): FlowNode[] {
  return [
    {
      name: "solar",
      label: "SOLAR",
      value: reading.solarKw.toFixed(1),
      isActive: reading.solarKw > SOLAR_PRODUCING_KW,
    },
    {
      name: "grid",
      label: "GRID",
      value: isGridUp ? `${String(Math.round(reading.gridVoltage))}V` : "OFF",
      isActive: isGridUp,
    },
    { name: "house", label: "HOUSE", value: reading.loadKw.toFixed(1), isActive: true },
    { name: "battery", label: "BATTERY", value: `${String(Math.round(reading.socPercent))}%`, isActive: true },
  ];
}

interface Geometry {
  start: { x: number; y: number };
  end: { x: number; y: number };
  unit: { x: number; y: number };
  control: { x: number; y: number };
}

function geometryOf(source: NodeName, destination: NodeName): Geometry {
  const origin = POSITIONS[source];
  const target = POSITIONS[destination];
  const length = Math.hypot(target.x - origin.x, target.y - origin.y);
  const unit = { x: (target.x - origin.x) / length, y: (target.y - origin.y) / length };
  return {
    start: { x: origin.x + unit.x * NODE_RADIUS, y: origin.y + unit.y * NODE_RADIUS },
    end: {
      x: target.x - unit.x * (NODE_RADIUS + ARROW_GAP_PX),
      y: target.y - unit.y * (NODE_RADIUS + ARROW_GAP_PX),
    },
    unit,
    control: {
      x: (origin.x + target.x) / 2 - unit.y * BOW_PX,
      y: (origin.y + target.y) / 2 + unit.x * BOW_PX,
    },
  };
}

function pathData(source: NodeName, destination: NodeName): string {
  const { start, end, control } = geometryOf(source, destination);
  return `M${String(start.x)} ${String(start.y)} Q${String(control.x)} ${String(control.y)} ${String(end.x)} ${String(end.y)}`;
}

/** A point on the quadratic curve, pushed outward so labels on crossing lines separate. */
function labelPoint(source: NodeName, destination: NodeName): { x: number; y: number } {
  const { start, end, control, unit } = geometryOf(source, destination);
  const rest = 1 - LABEL_SHARE;
  const curveX = rest * rest * start.x + 2 * LABEL_SHARE * rest * control.x + LABEL_SHARE * LABEL_SHARE * end.x;
  const curveY = rest * rest * start.y + 2 * LABEL_SHARE * rest * control.y + LABEL_SHARE * LABEL_SHARE * end.y;
  return { x: curveX - unit.y * LABEL_OFFSET_PX, y: curveY + unit.x * LABEL_OFFSET_PX };
}

export function EnergyFlow({ reading, mode }: EnergyFlowProps) {
  const isGridUp = mode === "grid" && reading.gridVoltage > GRID_PRESENT_VOLTS;
  const nodes = buildNodes(reading, isGridUp);
  // Grid power only exists while the grid is up, whatever the raw voltage says.
  const livePaths = deriveFlows(reading).filter((path) => path.from !== "grid" || isGridUp);
  const idleRoutes = ALL_ROUTES.filter(
    (route) => !livePaths.some((path) => path.from === route.from && path.to === route.to),
  );

  return (
    <svg
      viewBox="0 0 380 350"
      width="100%"
      role="img"
      aria-label={`Energy flow: solar ${fmtKw(reading.solarKw)}, house ${fmtKw(reading.loadKw)}, battery ${String(Math.round(reading.socPercent))}%`}
      className={styles.flow}
      data-mode={mode}
    >
      <defs>
        {ARROW_SOURCES.map((source) => (
          <marker
            key={source}
            id={`arrow-${source}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" className={styles.arrowhead} data-node={source} />
          </marker>
        ))}
      </defs>
      {idleRoutes.map((route) => (
        <path
          key={`idle-${route.from}-${route.to}`}
          d={pathData(route.from, route.to)}
          className={styles.idle}
         
        />
      ))}
      {livePaths.map((path) => {
        const label = labelPoint(path.from, path.to);
        return (
          <g key={`live-${path.from}-${path.to}`} data-node={path.from} className={styles.live}>
            <path
              d={pathData(path.from, path.to)}
              className={styles.line}
              markerEnd={`url(#arrow-${path.from})`}
              data-flow={`${path.from}-${path.to}`}
            />
            <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" className={styles.amount}>
              {path.kw.toFixed(1)} kW
            </text>
          </g>
        );
      })}
      {NODE_ORDER.map((name) => {
        const node = nodes.find((candidate) => candidate.name === name);
        if (!node) return null;
        const { x, y } = POSITIONS[name];
        return (
          <g key={name} className={styles.node} data-node={name} data-active={node.isActive ? "yes" : "no"}>
            <circle cx={x} cy={y} r={NODE_RADIUS} className={styles.ring} />
            <text x={x} y={y + 4} textAnchor="middle" className={styles.value}>
              {node.value}
            </text>
            <text
              x={x}
              y={name === "solar" ? y - NODE_RADIUS - 8 : y + NODE_RADIUS + 16}
              textAnchor="middle"
              className={styles.caption}
            >
              {node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
