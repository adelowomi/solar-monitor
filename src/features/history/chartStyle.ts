import type { CSSProperties } from "react";

export const CHART_AXIS_COLOR = "var(--control-muted)";
export const CHART_GRID_COLOR = "var(--control-border)";
export const CHART_FONT_SIZE = 11;
const TOOLTIP_FONT_SIZE = 12;
const TOOLTIP_RADIUS = 12;
export const CHART_MARGIN = { top: 0, right: 0, bottom: 0, left: -16 };
export const BAR_TOP_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

export const TOOLTIP_STYLE: CSSProperties = {
  background: "var(--control-panel)",
  border: "1px solid var(--control-border)",
  borderRadius: TOOLTIP_RADIUS,
  fontSize: TOOLTIP_FONT_SIZE,
  color: "var(--control-text)",
};

export const TOOLTIP_CURSOR = { fill: "var(--control-border)" };
