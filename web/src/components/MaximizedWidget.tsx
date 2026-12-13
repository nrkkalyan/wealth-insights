import { Badge, Center, CloseButton, Group, Loader, Modal, Stack, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { useWidgetDefs, useWidgetDetails } from '../api/widgetApi';
import { useUiStore } from '../state/uiStore';
import type { WidgetDefinition } from '../widgets/types';
import { DataTable } from './DataTable';
import { WidgetBody } from './WidgetBody';

/** Full-screen view: the widget drawn large, with its underlying records below. */
export function MaximizedWidget() {
  const widgetId = useUiStore((s) => s.maximized);
  const maximize = useUiStore((s) => s.maximize);
  const visual = useUiStore((s) => s.maximizedVisual);
  const own = useWidgetDefs().get(widgetId);
  // Drawn as the user shows it on their dashboard ("Show as").
  const def = own && visual ? { ...own, visual } : own;
  // Escape closes the record view on top first.
  const recordOpen = useUiStore((s) => s.records.length > 0);

  return (
    <Modal
      id="maximized-modal"
      opened={!!def}
      onClose={() => maximize(null)}
      closeOnEscape={!recordOpen}
      fullScreen
      withCloseButton={false}
      padding={0}
      transitionProps={{ transition: 'fade', duration: 120 }}
    >
      {def && <MaximizedContent key={def.id} def={def} onClose={() => maximize(null)} />}
    </Modal>
  );
}

function MaximizedContent({ def, onClose }: { def: WidgetDefinition; onClose: () => void }) {
  const widgetId = def.id;
  const [category, setCategory] = useState<string | undefined>();
  const { data, isPending } = useWidgetDetails(widgetId, category);
  const isTable = def.visual === 'table';

  return (
    <div id="maximized" className="maximized">
      <Group id="maximized-header" justify="space-between" className="maximized-header">
        <Stack id="maximized-heading" gap={2}>
          <Group id="maximized-title" gap="xs">
            <Title order={3}>{def.title}</Title>
            <Badge id="maximized-entity" size="sm" variant="default" tt="none">
              {def.entity}
            </Badge>
          </Group>
          <Text size="sm" c="dimmed">
            {def.description}
          </Text>
        </Stack>
        <CloseButton size="lg" onClick={onClose} aria-label="Close (Esc)" />
      </Group>

      {!isTable && (
        <div id="maximized-visual" className={`maximized-visual ${def.visual === 'kpi' ? 'is-kpi' : ''}`}>
          <WidgetBody idPrefix="maximized-visual" def={def} large onSelect={setCategory} />
        </div>
      )}

      <div id="maximized-records" className="maximized-records">
        <Group id="maximized-records-header" gap="xs" mb="xs">
          <Title order={5}>Records</Title>
          {category ? (
            <Badge
              id="maximized-category"
              variant="light"
              tt="none"
              rightSection={<CloseButton size="xs" aria-label="Clear filter" onClick={() => setCategory(undefined)} />}
            >
              {category}
            </Badge>
          ) : (
            def.dataKind === 'category' && (
              <Text size="xs" c="dimmed">
                Click a bar or slice to filter
              </Text>
            )
          )}
        </Group>
        {isPending || !data ? (
          <Center id="maximized-records-loading" h={160}>
            <Loader size="sm" type="dots" />
          </Center>
        ) : (
          <DataTable
            idPrefix="maximized-records"
            key={category ?? 'all'}
            columns={data.columns}
            rows={data.rows}
            rowLink={data.rowLink}
            interactive
            pageSize={20}
          />
        )}
      </div>
    </div>
  );
}
