import { Text } from '@mantine/core';
import { formatValue } from '../../lib/format';
import type { Status, StatusBand, ValueFormat } from '../../widgets/types';
import { StatusBadge } from './KpiTile';
import { INK, STATUS } from './palette';

interface Props {
  /** Start of every element id in the chart; a chart can be on a page more than once. */
  idPrefix: string;
  value: number;
  format: ValueFormat;
  caption?: string;
  status?: Status;
  statusLabel?: string;
  bands: StatusBand[];
  large?: boolean;
}

interface Segment {
  from: number;
  to: number;
  status: Status;
  label: string;
}

/**
 * The scale of a KPI, from its status bands: from 0 to one band-width past the last threshold (or past the value, if
 * it is higher), one segment per band.
 */
function kpiScale(bands: StatusBand[], value: number): { max: number; segments: Segment[] } {
  const sorted = [...bands].sort((a, b) => (a.fromValue ?? -Infinity) - (b.fromValue ?? -Infinity));
  const thresholds = sorted.map((b) => b.fromValue).filter((v): v is number => v !== null && v > 0);
  const last = thresholds.at(-1) ?? 1;
  const before = thresholds.at(-2) ?? 0;
  const max = Math.max(last + (last - before), value * 1.1, 1);
  const segments = sorted
    .map((b, i) => ({
      from: Math.max(b.fromValue ?? 0, 0),
      to: Math.min(sorted[i + 1]?.fromValue ?? max, max),
      status: b.status,
      label: b.label,
    }))
    .filter((s) => s.to > s.from);
  return { max, segments };
}

function Headline({ idPrefix, value, format, caption, status, statusLabel, large }: Omit<Props, 'bands'>) {
  return (
    <div id={`${idPrefix}-headline`} className="kpi-scale-headline">
      <Text fw={650} className="kpi-scale-value" style={{ fontSize: large ? 44 : undefined }}>
        {formatValue(value, format, !large)}
      </Text>
      <div id={`${idPrefix}-headline-meta`} className="kpi-meta">
        {status && <StatusBadge id={`${idPrefix}-status`} status={status} label={statusLabel} />}
        {caption && (
          <Text size="xs" c="dimmed" truncate>
            {caption}
          </Text>
        )}
      </div>
    </div>
  );
}

const R = 80;
const CX = 100;
const CY = 106;
const point = (t: number, r = R) => {
  const a = Math.PI * (1 - t);
  return { x: CX + r * Math.cos(a), y: CY - r * Math.sin(a) };
};

/** A half-circle dial: the status bands as coloured segments, and a needle at the value. */
export function GaugeChart({ bands, ...p }: Props) {
  const { max, segments } = kpiScale(bands, p.value);
  const t = (v: number) => Math.min(Math.max(v / max, 0), 1);
  const needle = point(t(p.value), R - 14);
  return (
    <div id={`${p.idPrefix}-gauge`} className="kpi-scale gauge">
      <svg viewBox="0 0 200 116" className="gauge-dial" role="img" aria-label={`Gauge at ${p.value}`}>
        {segments.map((s) => {
          const a = point(t(s.from));
          const b = point(t(s.to));
          return (
            <path
              key={s.label}
              d={`M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`}
              fill="none"
              stroke={STATUS[s.status]}
              strokeOpacity={0.45}
              strokeWidth={16}
            >
              <title>
                {s.label}: {formatValue(s.from, p.format)} to {formatValue(s.to, p.format)}
              </title>
            </path>
          );
        })}
        {segments.slice(1).map((s) => {
          const at = point(t(s.from), R + 15);
          return (
            <text key={s.label} x={at.x} y={at.y} fontSize={9} fill={INK.secondary} textAnchor="middle">
              {formatValue(s.from, p.format, true)}
            </text>
          );
        })}
        <line x1={CX} y1={CY} x2={needle.x} y2={needle.y} stroke={INK.primary} strokeWidth={3} strokeLinecap="round" />
        <circle cx={CX} cy={CY} r={6} fill={INK.primary} />
      </svg>
      <Headline {...p} />
    </div>
  );
}

/** A bullet chart: the value as a dark bar over the status bands, with the thresholds marked under it. */
export function BulletChart({ bands, ...p }: Props) {
  const { max, segments } = kpiScale(bands, p.value);
  const pct = (v: number) => `${Math.min(Math.max(v / max, 0), 1) * 100}%`;
  return (
    <div id={`${p.idPrefix}-bullet`} className="kpi-scale bullet">
      <Headline {...p} />
      <div id={`${p.idPrefix}-bullet-bar`} className="bullet-bar">
        <svg width="100%" height="100%" role="img" aria-label={`Bullet chart at ${p.value}`}>
          {segments.map((s) => (
            <rect
              key={s.label}
              x={pct(s.from)}
              width={pct(s.to - s.from)}
              y="0"
              height="100%"
              fill={STATUS[s.status]}
              fillOpacity={0.35}
            >
              <title>
                {s.label}: {formatValue(s.from, p.format)} to {formatValue(s.to, p.format)}
              </title>
            </rect>
          ))}
          <rect x="0" width={pct(p.value)} y="32%" height="36%" rx={2} fill={INK.primary} />
        </svg>
      </div>
      <div id={`${p.idPrefix}-bullet-ticks`} className="bullet-ticks">
        {segments.map((s) => (
          <Text key={s.label} size="xs" c="dimmed" className="bullet-tick" style={{ left: pct(s.from) }}>
            {formatValue(s.from, p.format, true)}
          </Text>
        ))}
      </div>
    </div>
  );
}
