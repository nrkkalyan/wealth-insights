import { Text, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { formatValue } from '../../lib/format';
import type { ValueFormat } from '../../widgets/types';
import { ChartTooltip } from './ChartTooltip';
import { SERIES } from './palette';

interface Props {
  /** Start of every element id in the chart; a chart can be on a page more than once. */
  idPrefix: string;
  items: { label: string; value: number }[];
  format: ValueFormat;
  onSelect?: (label: string) => void;
}

const SIDE = 10; // 10 × 10 squares: each one is 1% of the total
const CELL = 10;
const GAP = 1.2;

/** Whole squares per category that add up to 100, rounding the largest remainders up (no category lost to rounding). */
function squares(values: number[], total: number): number[] {
  const exact = values.map((v) => (v / total) * SIDE * SIDE);
  const whole = exact.map(Math.floor);
  let left = SIDE * SIDE - whole.reduce((s, n) => s + n, 0);
  const order = exact.map((e, i) => ({ i, rest: e - whole[i] })).sort((a, b) => b.rest - a.rest);
  for (const { i } of order) {
    if (left-- <= 0) break;
    whole[i] += 1;
  }
  return whole;
}

/** Part-of-whole as 100 squares, one per percent, coloured by category, with a legend that shows the values. */
export function WaffleChart({ idPrefix, items, format, onSelect }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const shown = items.filter((i) => i.value > 0);
  const total = shown.reduce((s, i) => s + i.value, 0);
  const counts = squares(
    shown.map((i) => i.value),
    total,
  );
  const cells = counts.flatMap((n, idx) => Array.from({ length: n }, () => idx));
  const hovered = active === null ? undefined : shown[active];

  return (
    <div id={`${idPrefix}-waffle`} className="waffle">
      <div id={`${idPrefix}-waffle-chart`} className="waffle-chart" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${SIDE * CELL} ${SIDE * CELL}`} role="img" aria-label="Waffle chart">
          {cells.map((idx, n) => (
            <rect
              key={n}
              x={(n % SIDE) * CELL + GAP / 2}
              y={Math.floor(n / SIDE) * CELL + GAP / 2}
              width={CELL - GAP}
              height={CELL - GAP}
              rx={1.5}
              fill={SERIES[idx % SERIES.length]}
              opacity={active === null || active === idx ? 1 : 0.3}
              style={{ cursor: onSelect ? 'pointer' : undefined }}
              onMouseEnter={() => setActive(idx)}
              onClick={() => onSelect?.(shown[idx].label)}
            />
          ))}
        </svg>
        {hovered && (
          <div id={`${idPrefix}-waffle-tooltip`} className="waffle-tooltip">
            <ChartTooltip
              id={`${idPrefix}-tooltip`}
              active
              label={hovered.label}
              value={hovered.value}
              color={SERIES[active! % SERIES.length]}
              format={format}
              share={hovered.value / total}
              hint={onSelect ? 'Click to see records' : undefined}
            />
          </div>
        )}
      </div>
      <ul className="donut-legend">
        {shown.map((d, idx) => (
          <li key={d.label} onMouseEnter={() => setActive(idx)} onMouseLeave={() => setActive(null)}>
            <UnstyledButton className="legend-row" onClick={() => onSelect?.(d.label)} disabled={!onSelect}>
              <span className="swatch" style={{ background: SERIES[idx % SERIES.length] }} />
              <Text size="xs" className="legend-label" truncate>
                {d.label}
              </Text>
              <Text size="xs" fw={600} className="legend-value">
                {formatValue(d.value, format, true)}
              </Text>
              <Text size="xs" c="dimmed" className="legend-share">
                {counts[idx]}%
              </Text>
            </UnstyledButton>
          </li>
        ))}
        <li className="legend-total">
          <Text size="xs" c="dimmed">
            1 square = 1% of {formatValue(total, format, true)}
          </Text>
        </li>
      </ul>
    </div>
  );
}
