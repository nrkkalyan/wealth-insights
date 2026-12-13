import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatValue } from '../../lib/format';
import type { ValueFormat } from '../../widgets/types';
import { ChartTooltip } from './ChartTooltip';
import { INK, SERIES } from './palette';

interface Props {
  /** Start of every element id in the chart; a chart can be on a page more than once. */
  idPrefix: string;
  items: { label: string; value: number }[];
  format: ValueFormat;
  horizontal?: boolean;
  /** Draws each bar as a thin stem with a dot at its value (horizontal). */
  lollipop?: boolean;
  onSelect?: (label: string) => void;
}

interface BarShape {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

/** A lollipop: a 2px stem from the axis to the value, and a dot on the value. */
function Lollipop({ x = 0, y = 0, width = 0, height = 0 }: BarShape) {
  const cy = y + height / 2;
  return (
    <g>
      <rect x={x} y={y} width={Math.max(width, 1)} height={height} fill="transparent" />
      <line x1={x} y1={cy} x2={x + width} y2={cy} stroke={SERIES[0]} strokeWidth={2} />
      <circle cx={x + width} cy={cy} r={6} fill={SERIES[0]} stroke={INK.surface} strokeWidth={2} />
    </g>
  );
}

const tick = { fontSize: 12, fill: INK.secondary };

/** Single-series bar chart: one color, since the bars compare magnitudes of one measure. */
export function CategoryBarChart({ idPrefix, items, format, horizontal: across, lollipop, onSelect }: Props) {
  const horizontal = across || lollipop;
  const tickFormatter = (v: number) => formatValue(v, format, true);
  const tooltip = (
    <Tooltip
      cursor={{ fill: 'rgba(0,0,0,0.04)' }}
      content={({ active, payload, label }) => (
        <ChartTooltip
          id={`${idPrefix}-tooltip`}
          active={active}
          label={label}
          value={payload?.[0]?.value as number | undefined}
          color={SERIES[0]}
          format={format}
          hint={onSelect ? 'Click to see records' : undefined}
        />
      )}
    />
  );
  const bar = (
    <Bar
      dataKey="value"
      fill={SERIES[0]}
      radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
      maxBarSize={horizontal ? 22 : 48}
      shape={lollipop ? (props: unknown) => <Lollipop {...(props as BarShape)} /> : undefined}
      cursor={onSelect ? 'pointer' : undefined}
      onClick={(_, index) => onSelect?.(items[index].label)}
      isAnimationActive={false}
    />
  );

  return (
    <ResponsiveContainer id={`${idPrefix}-bar-chart`} width="100%" height="100%">
      {horizontal ? (
        <BarChart data={items} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }} barCategoryGap={4}>
          <CartesianGrid horizontal={false} stroke={INK.grid} />
          <XAxis type="number" tick={tick} tickFormatter={tickFormatter} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            tick={tick}
            width={110}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          {tooltip}
          {bar}
        </BarChart>
      ) : (
        <BarChart data={items} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke={INK.grid} />
          <XAxis dataKey="label" tick={tick} axisLine={{ stroke: INK.grid }} tickLine={false} interval={0} />
          <YAxis tick={tick} tickFormatter={tickFormatter} axisLine={false} tickLine={false} width={56} />
          {tooltip}
          {bar}
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}
