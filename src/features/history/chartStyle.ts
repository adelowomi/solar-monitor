import type { CSSProperties } from "react";

export const CHART_AXIS_COLOR = "var(--page-chart-axis)";
export const CHART_GRID_COLOR = "var(--page-chart-line)";
export const CHART_FONT_SIZE = 11;
const TOOLTIP_FONT_SIZE = 12;
const TOOLTIP_RADIUS = 12;
export const CHART_Y_AXIS_WIDTH = 48;
export const STACK_SEPARATOR_WIDTH = 1;
const CHART_TOP_MARGIN = 8;
export const CHART_MARGIN = { top: CHART_TOP_MARGIN, right: 0, bottom: 0, left: 0 };
export const BAR_TOP_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

export const TOOLTIP_STYLE: CSSProperties = {
  background: "var(--page-tooltip-bg)",
  border: "1px solid var(--page-card-border)",
  borderRadius: TOOLTIP_RADIUS,
  fontSize: TOOLTIP_FONT_SIZE,
  color: "var(--page-ink)",
};

export const TOOLTIP_CURSOR = { fill: "var(--page-chart-line)" };
