import { Badge, Center, CloseButton, Drawer, Group, Loader, Text } from '@mantine/core';
import { useWidgetDefs, useWidgetDetails } from '../api/widgetApi';
import { useUiStore } from '../state/uiStore';
import { DataTable } from './DataTable';

/** Side panel with the records behind a widget (optionally narrowed to one clicked category). */
export function DetailsPanel() {
  const detail = useUiStore((s) => s.detail);
  const closeDetails = useUiStore((s) => s.closeDetails);
  const openDetails = useUiStore((s) => s.openDetails);
  // Escape closes the record view on top first.
  const recordOpen = useUiStore((s) => s.records.length > 0);
  const def = useWidgetDefs().get(detail?.widgetId);
  const { data, isPending } = useWidgetDetails(detail?.widgetId, detail?.category);

  return (
    <Drawer
      id="details-drawer"
      opened={!!detail}
      onClose={closeDetails}
      closeOnEscape={!recordOpen}
      position="right"
      size="min(1100px, 90vw)"
      title={def?.title ?? 'Details'}
      styles={{ title: { fontWeight: 700, fontSize: 18 } }}
    >
      <Group id="details-badges" gap={6} mb="xs">
        <Badge id="details-entity" size="sm" variant="default" tt="none">
          {def?.entity}
        </Badge>
        {detail?.category && (
          <Badge
            id="details-category"
            size="sm"
            variant="light"
            tt="none"
            rightSection={
              <CloseButton size="xs" aria-label="Clear filter" onClick={() => openDetails(detail.widgetId)} />
            }
          >
            {detail.category}
          </Badge>
        )}
      </Group>
      {isPending || !data ? (
        <Center id="details-loading" h={200}>
          <Loader size="sm" type="dots" />
        </Center>
      ) : (
        <>
          <Text size="xs" c="dimmed" mb="sm">
            {data.title}
          </Text>
          <DataTable
            idPrefix="details"
            key={`${detail?.widgetId}-${detail?.category}`}
            columns={data.columns}
            rows={data.rows}
            rowLink={data.rowLink}
            interactive
          />
        </>
      )}
    </Drawer>
  );
}
