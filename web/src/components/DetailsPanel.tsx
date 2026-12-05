import { Badge, Center, CloseButton, Drawer, Group, Loader, Text } from '@mantine/core';
import { useWidgetDetails } from '../api/widgetApi';
import { useUiStore } from '../state/uiStore';
import { getWidget } from '../widgets/registry';
import { DataTable } from './DataTable';

/** Side panel with the records behind a widget (optionally narrowed to one clicked category). */
export function DetailsPanel() {
  const detail = useUiStore((s) => s.detail);
  const closeDetails = useUiStore((s) => s.closeDetails);
  const openDetails = useUiStore((s) => s.openDetails);
  const def = detail ? getWidget(detail.widgetId) : undefined;
  const { data, isPending } = useWidgetDetails(detail?.widgetId, detail?.category);

  return (
    <Drawer
      opened={!!detail}
      onClose={closeDetails}
      position="right"
      size="min(1100px, 90vw)"
      title={def?.title ?? 'Details'}
      styles={{ title: { fontWeight: 700, fontSize: 18 } }}
    >
      <Group gap={6} mb="xs">
        <Badge size="sm" variant="default" tt="none">
          {def?.entity}
        </Badge>
        {detail?.category && (
          <Badge
            size="sm"
            variant="light"
            tt="none"
            rightSection={<CloseButton size="xs" aria-label="Clear filter" onClick={() => openDetails(detail.widgetId)} />}
          >
            {detail.category}
          </Badge>
        )}
      </Group>
      {isPending || !data ? (
        <Center h={200}>
          <Loader size="sm" type="dots" />
        </Center>
      ) : (
        <>
          <Text size="xs" c="dimmed" mb="sm">
            {data.title}
          </Text>
          <DataTable key={`${detail?.widgetId}-${detail?.category}`} columns={data.columns} rows={data.rows} interactive />
        </>
      )}
    </Drawer>
  );
}
