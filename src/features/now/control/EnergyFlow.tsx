import { fmtKw } from "../../../shared/format";
import type { HouseReading } from "../houseState";
import { GRID_PRESENT_VOLTS, SOLAR_PRODUCING_KW } from "./batteryDirection";
import styles from "./EnergyFlow.module.css";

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
  x: number;
  y: number;
  isActive: boolean;
}

const HUB = { x: 150, y: 110 };

function buildNodes(reading: HouseReading, mode: FlowMode): FlowNode[] {
  const isGridUp = mode === "grid" && reading.gridVoltage > GRID_PRESENT_VOLTS;
  return [
    {
      name: "solar",
      label: "SOLAR",
      value: reading.solarKw.toFixed(1),
      x: 55,
      y: 45,
      isActive: reading.solarKw > SOLAR_PRODUCING_KW,
    },
    {
      name: "grid",
      label: "GRID",
      value: isGridUp ? `${String(Math.round(reading.gridVoltage))}V` : "OFF",
      x: 245,
      y: 45,
      isActive: isGridUp,
    },
    {
      name: "battery",
      label: "BATT",
      value: `${String(Math.round(reading.socPercent))}%`,
      x: 55,
      y: 165,
      isActive: true,
    },
    {
      name: "house",
      label: "HOUSE",
      value: reading.loadKw.toFixed(1),
      x: 245,
      y: 165,
      isActive: true,
    },
  ];
}

export function EnergyFlow({ reading, mode }: EnergyFlowProps) {
  const nodes = buildNodes(reading, mode);
  return (
    <svg
      viewBox="0 0 300 230"
      width="100%"
      role="img"
      aria-label={`Energy flow: solar ${fmtKw(reading.solarKw)}, house ${fmtKw(reading.loadKw)}, battery ${String(Math.round(reading.socPercent))}%`}
      className={styles.flow}
      data-mode={mode}
    >
      {nodes.map((node) => (
        <line
          key={`wire-${node.name}`}
          x1={node.x}
          y1={node.y + 5}
          x2={HUB.x}
          y2={HUB.y}
          className={styles.wire}
          data-node={node.name}
          data-active={node.isActive ? "yes" : "no"}
        />
      ))}
      <circle cx={HUB.x} cy={HUB.y} r="10" className={styles.hub} />
      {nodes.map((node) => (
        <g
          key={node.name}
          className={styles.node}
          data-node={node.name}
          data-active={node.isActive ? "yes" : "no"}
        >
          <circle cx={node.x} cy={node.y} r="27" className={styles.ring} />
          <text x={node.x} y={node.y + 4} textAnchor="middle" className={styles.value}>
            {node.value}
          </text>
          <text x={node.x} y={node.y + 45} textAnchor="middle" className={styles.caption}>
            {node.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
