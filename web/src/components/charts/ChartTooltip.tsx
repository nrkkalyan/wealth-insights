import { Paper, Text } from '@mantine/core';
import { formatValue } from '../../lib/format';
import type { ValueFormat } from '../../widgets/types';

interface Props {
  id: string;
  active?: boolean;
  label?: string | number;
  value?: number;
  color?: string;
  format: ValueFormat;
  share?: number; // 0..1, for part-of-whole charts
  hint?: string;
}

export function ChartTooltip({ id, active, label, value, color, format, share, hint }: Props) {
  if (!active || value === undefined) return null;
  return (
    <Paper id={id} shadow="md" p="xs" radius="sm" withBorder bg="white" style={{ pointerEvents: 'none' }}>
      <Text size="xs" c="dimmed" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {color && <span style={{ width: 8, height: 8, borderRadius: 2, background: color, display: 'inline-block' }} />}
        {label}
      </Text>
      <Text size="sm" fw={600}>
        {formatValue(value, format)}
        {share !== undefined && (
          <Text span size="xs" c="dimmed" fw={400}>
            {' '}
            · {(share * 100).toFixed(1)}%
          </Text>
        )}
      </Text>
      {hint && (
        <Text size="xs" c="dimmed" mt={2}>
          {hint}
        </Text>
      )}
    </Paper>
  );
}
