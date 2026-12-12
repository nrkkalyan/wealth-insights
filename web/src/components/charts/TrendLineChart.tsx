import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatValue } from '../../lib/format';
import type { ValueFormat } from '../../widgets/types';
import { ChartTooltip } from './ChartTooltip';
import { INK, SERIES } from './palette';

interface Props {
  /** Start of every element id in the chart; a chart can be on a page more than once. */
  idPrefix: string;
  points: { label: string; value: number }[];
  format: ValueFormat;
}

const tick = { fontSize: 12, fill: INK.secondary };

export function TrendLineChart({ idPrefix, points, format }: Props) {
  return (
    <ResponsiveContainer id={`${idPrefix}-line-chart`} width="100%" height="100%">
      <LineChart data={points} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke={INK.grid} />
        <XAxis dataKey="label" tick={tick} axisLine={{ stroke: INK.grid }} tickLine={false} minTickGap={16} />
        <YAxis
          tick={tick}
          tickFormatter={(v: number) => formatValue(v, format, true)}
          axisLine={false}
          tickLine={false}
          width={64}
          domain={['auto', 'auto']}
        />
        <Tooltip
          cursor={{ stroke: INK.secondary, strokeDasharray: '3 3' }}
          content={({ active, payload, label }) => (
            <ChartTooltip
              id={`${idPrefix}-tooltip`}
              active={active}
              label={label}
              value={payload?.[0]?.value as number | undefined}
              color={SERIES[0]}
              format={format}
            />
          )}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={SERIES[0]}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, stroke: INK.surface, strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
