/**
 * Shared type definitions for Recharts callback props.
 * Recharts uses untyped callback props for formatters, tooltips, and labels.
 * These interfaces provide proper typing instead of `any`.
 */

/** Payload item inside a Recharts Tooltip */
export interface TooltipPayloadItem {
  value: number;
  name: string;
  dataKey: string;
  color: string;
  payload: Record<string, unknown>;
}

/** Props for a custom Recharts Tooltip component */
export interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
}

/** Props for the persian pie label renderer */
export interface PersianPieLabelProps {
  cx: number;
  cy: number;
  midAngle: number;
  innerRadius: number;
  outerRadius: number;
  percent: number;
  name: string;
  x?: number;
  y?: number;
}

/** Props for the Recharts Legend formatter */
export interface LegendEntry {
  value: string;
  color: string;
  dataKey?: string;
}

/** Generic chart data entry with a name and value */
export interface ChartDataEntry {
  name: string;
  value: number;
  color?: string;
}

/** Record<string, unknown> alternative for loosely-typed API response objects */
export type ApiResponse = Record<string, unknown>;
