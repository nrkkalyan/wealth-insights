import { Badge, Text } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck, IconAlertOctagon } from '@tabler/icons-react';
import { formatValue } from '../../lib/format';
import type { Status, ValueFormat } from '../../widgets/types';
import { INK, STATUS } from './palette';

interface Props {
  /** Start of every element id in the tile; a tile can be on a page more than once. */
  idPrefix: string;
  value: number;
  format: ValueFormat;
  caption?: string;
  status?: Status;
  statusLabel?: string;
  large?: boolean;
}

const STATUS_ICON = { good: IconCircleCheck, warning: IconAlertTriangle, critical: IconAlertOctagon };

/** A KPI's status as icon + label on a tint of its colour, so it never relies on colour alone. */
export function StatusBadge({ id, status, label }: { id: string; status: Status; label?: string }) {
  const Icon = STATUS_ICON[status];
  return (
    <Badge
      id={id}
      size="sm"
      variant="light"
      radius="sm"
      leftSection={<Icon size={12} color={STATUS[status]} />}
      styles={{ root: { color: INK.primary, background: `${STATUS[status]}22`, textTransform: 'none' } }}
    >
      {label}
    </Badge>
  );
}

/** Single headline number. Status is shown as icon + label + color, never color alone. */
export function KpiTile({ idPrefix, value, format, caption, status, statusLabel, large }: Props) {
  const Icon = status ? STATUS_ICON[status] : null;
  return (
    <div
      id={`${idPrefix}-kpi`}
      className="kpi"
      style={status ? { borderLeftColor: STATUS[status] } : undefined}
      data-status={status}
    >
      <Text className="kpi-value" fw={650} style={{ fontSize: large ? 56 : undefined }}>
        {formatValue(value, format, !large)}
      </Text>
      <div id={`${idPrefix}-kpi-meta`} className="kpi-meta">
        {caption && (
          <Text size="xs" c="dimmed" truncate>
            {caption}
          </Text>
        )}
        {status && Icon && <StatusBadge id={`${idPrefix}-kpi-status`} status={status} label={statusLabel} />}
      </div>
    </div>
  );
}
