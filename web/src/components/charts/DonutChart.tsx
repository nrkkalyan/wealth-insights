import { UnstyledButton, Text } from '@mantine/core';
import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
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
  /** false draws a pie: no hole, and the total heads the legend instead. */
  hole?: boolean;
}

/** Part-of-whole donut with a legend that also shows values, so identity never relies on color alone. */
export function DonutChart({ idPrefix, items, format, onSelect, hole = true }: Props) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const data = items.map((item, idx) => ({ ...item, fill: SERIES[idx % SERIES.length] }));

  return (
    <div id={`${idPrefix}-donut`} className="donut">
      <div id={`${idPrefix}-donut-chart`} className="donut-chart">
        <ResponsiveContainer id={`${idPrefix}-donut-plot`} width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius={hole ? '58%' : 0}
              outerRadius="92%"
              stroke={INK.surface}
              strokeWidth={2}
              isAnimationActive={false}
              cursor={onSelect ? 'pointer' : undefined}
              onClick={(_, index) => onSelect?.(items[index].label)}
            />
            <Tooltip
              content={({ active, payload }) => {
                const p = payload?.[0];
                const value = p?.value as number | undefined;
                return (
                  <ChartTooltip
                    id={`${idPrefix}-tooltip`}
                    active={active}
                    label={p?.name}
                    value={value}
                    color={(p?.payload as { fill?: string } | undefined)?.fill}
                    format={format}
                    share={value !== undefined && total ? value / total : undefined}
                    hint={onSelect ? 'Click to see records' : undefined}
                  />
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {hole && (
          <div id={`${idPrefix}-donut-total`} className="donut-total">
            <Text size="xs" c="dimmed">
              Total
            </Text>
            <Text fw={600} size="sm">
              {formatValue(total, format, true)}
            </Text>
          </div>
        )}
      </div>
      <ul className="donut-legend">
        {!hole && (
          <li className="legend-total">
            <Text size="xs" c="dimmed">
              Total
            </Text>
            <Text size="xs" fw={600}>
              {formatValue(total, format, true)}
            </Text>
          </li>
        )}
        {data.map((d) => (
          <li key={d.label}>
            <UnstyledButton className="legend-row" onClick={() => onSelect?.(d.label)} disabled={!onSelect}>
              <span className="swatch" style={{ background: d.fill }} />
              <Text size="xs" className="legend-label" truncate>
                {d.label}
              </Text>
              <Text size="xs" fw={600} className="legend-value">
                {formatValue(d.value, format, true)}
              </Text>
              <Text size="xs" c="dimmed" className="legend-share">
                {total ? `${((d.value / total) * 100).toFixed(0)}%` : ''}
              </Text>
            </UnstyledButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
