import { Text } from '@mantine/core';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatValue } from '../../lib/format';
import type { ValueFormat } from '../../widgets/types';
import { ChartTooltip } from './ChartTooltip';
import { INK, SERIES } from './palette';

interface Props {
  /** Start of every element id in the chart; a chart can be on a page more than once. */
  idPrefix: string;
  items: { label: string; value: number }[];
  format: ValueFormat;
  onSelect?: (label: string) => void;
}

const tick = { fontSize: 12, fill: INK.secondary };
const pct = (v: number) => `${Math.round(v)}%`;

/**
 * Pareto: categories largest first, each bar its share of the total, and a line adding the shares up, so it shows how
 * few categories make up most of the total (the 80% line). Both are percentages on one axis.
 */
export function ParetoChart({ idPrefix, items, format, onSelect }: Props) {
  const total = items.reduce((s, i) => s + Math.max(i.value, 0), 0);
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const data = sorted.map((i, n) => {
    const upTo = sorted.slice(0, n + 1).reduce((s, x) => s + x.value, 0);
    return { ...i, share: (i.value / total) * 100, cumulative: (upTo / total) * 100 };
  });

  return (
    <div id={`${idPrefix}-pareto`} className="pareto">
      <ul className="chart-legend">
        <li>
          <span className="swatch" style={{ background: SERIES[0] }} />
          <Text size="xs" span>
            Share of total
          </Text>
        </li>
        <li>
          <span className="swatch-line" style={{ background: SERIES[1] }} />
          <Text size="xs" span>
            Cumulative share
          </Text>
        </li>
      </ul>
      <div id={`${idPrefix}-pareto-chart`} className="pareto-chart">
        <ResponsiveContainer id={`${idPrefix}-pareto-plot`} width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke={INK.grid} />
            <XAxis dataKey="label" tick={tick} axisLine={{ stroke: INK.grid }} tickLine={false} interval={0} />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={tick}
              tickFormatter={pct}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <ReferenceLine y={80} stroke={INK.secondary} strokeDasharray="4 4" />
            <Tooltip
              cursor={{ fill: 'rgba(0,0,0,0.04)' }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                return (
                  <ChartTooltip
                    id={`${idPrefix}-tooltip`}
                    active={active}
                    label={p?.label}
                    value={p?.value}
                    color={SERIES[0]}
                    format={format}
                    share={p ? p.share / 100 : undefined}
                    hint={
                      p
                        ? `Cumulative ${p.cumulative.toFixed(1)}%${onSelect ? ' · click to see records' : ''}`
                        : undefined
                    }
                  />
                );
              }}
            />
            <Bar
              dataKey="share"
              fill={SERIES[0]}
              radius={[4, 4, 0, 0]}
              maxBarSize={48}
              cursor={onSelect ? 'pointer' : undefined}
              onClick={(_, index) => onSelect?.(data[index].label)}
              isAnimationActive={false}
            />
            <Line
              dataKey="cumulative"
              stroke={SERIES[1]}
              strokeWidth={2}
              dot={{ r: 4, fill: SERIES[1], stroke: INK.surface, strokeWidth: 2 }}
              activeDot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <Text size="xs" c="dimmed" className="chart-note">
        Total {formatValue(total, format, true)} · dashed line at 80%
      </Text>
    </div>
  );
}
