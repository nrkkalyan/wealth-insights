import { Text } from '@mantine/core';
import { ResponsiveContainer, Tooltip, Treemap, type TreemapNode } from 'recharts';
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

// One hue, darker for larger values: area already shows the size and every tile names its category, so colour does
// not have to tell categories apart (and there may be more of them than the categorical palette has slots).
const BASE = SERIES[0];
const LIGHTEST = 0.72; // how far the smallest tile is mixed towards white

function mixWithWhite(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (1 - t) + 255 * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

/** White text on the darker tiles, ink on the lighter ones (WCAG contrast, whichever is higher). */
function textOn(t: number): string {
  const n = parseInt(BASE.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const ch = (shift: number) => lin(((n >> shift) & 255) * (1 - t) + 255 * t);
  const lum = 0.2126 * ch(16) + 0.7152 * ch(8) + 0.0722 * ch(0);
  const inkLum = 0.0074; // #00005e
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / (inkLum + 0.05) ? '#ffffff' : INK.primary;
}

interface Tile {
  name: string;
  value: number;
  fill: string;
  text: string;
  [key: string]: unknown;
}

/** Part-of-whole as tiles: each category's area is its share of the total. Click a tile to see its records. */
export function TreemapChart({ idPrefix, items, format, onSelect }: Props) {
  const shown = items.filter((i) => i.value > 0);
  const hidden = items.length - shown.length;
  const total = shown.reduce((s, i) => s + i.value, 0);
  const ranked = [...shown].sort((a, b) => b.value - a.value);
  const steps = Math.max(ranked.length - 1, 1);
  const data: Tile[] = shown.map((item) => {
    const t = (ranked.indexOf(item) / steps) * LIGHTEST;
    return { name: item.label, value: item.value, fill: mixWithWhite(BASE, t), text: textOn(t) };
  });

  const renderTile = (node: TreemapNode) => {
    const { x, y, width, height, depth, name } = node;
    if (depth !== 1 || width <= 0 || height <= 0) return <g />;
    const tile = node as unknown as Tile;
    const showName = width > 56 && height > 24;
    const showValue = width > 56 && height > 42;
    return (
      <g style={{ cursor: onSelect ? 'pointer' : undefined }} onClick={() => onSelect?.(name)}>
        <rect x={x} y={y} width={width} height={height} rx={4} fill={tile.fill} stroke={INK.surface} strokeWidth={2} />
        {showName && (
          <text x={x + 8} y={y + 18} fill={tile.text} fontSize={12} fontWeight={600}>
            {fit(name, width - 16, 7)}
          </text>
        )}
        {showValue && (
          <text x={x + 8} y={y + 34} fill={tile.text} fontSize={11} opacity={0.9}>
            {fit(formatValue(tile.value, format, true), width - 16, 6.5)}
          </text>
        )}
      </g>
    );
  };

  if (!data.length) {
    return (
      <div id={`${idPrefix}-treemap-empty`} className="treemap-empty">
        <Text size="sm" c="dimmed">
          No positive values to draw.
        </Text>
      </div>
    );
  }

  return (
    <div id={`${idPrefix}-treemap`} className="treemap">
      <div id={`${idPrefix}-treemap-chart`} className="treemap-chart">
        <ResponsiveContainer id={`${idPrefix}-treemap-plot`} width="100%" height="100%">
          <Treemap
            data={data}
            dataKey="value"
            nameKey="name"
            aspectRatio={4 / 3}
            isAnimationActive={false}
            content={renderTile}
          >
            <Tooltip
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as Tile | undefined;
                return (
                  <ChartTooltip
                    id={`${idPrefix}-tooltip`}
                    active={active}
                    label={p?.name}
                    value={p?.value}
                    color={p?.fill}
                    format={format}
                    share={p && total ? p.value / total : undefined}
                    hint={onSelect ? 'Click to see records' : undefined}
                  />
                );
              }}
            />
          </Treemap>
        </ResponsiveContainer>
      </div>
      {hidden > 0 && (
        <Text size="xs" c="dimmed" className="treemap-note">
          {hidden} {hidden === 1 ? 'category' : 'categories'} with zero or negative values not shown
        </Text>
      )}
    </div>
  );
}

/** Shortens text to roughly fit a width, at about charWidth pixels a character. */
function fit(text: string, width: number, charWidth: number): string {
  const max = Math.floor(width / charWidth);
  return text.length <= max ? text : `${text.slice(0, Math.max(max - 1, 1))}…`;
}
