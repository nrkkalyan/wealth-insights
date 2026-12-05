import { Badge, Button, Card, Chip, Drawer, Group, ScrollArea, Stack, Text, TextInput, ThemeIcon } from '@mantine/core';
import {
  IconChartBar,
  IconChartDonut,
  IconChartLine,
  IconCheck,
  IconHash,
  IconPlus,
  IconSearch,
  IconTable,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useCurrentDashboard, useDashboardStore } from '../state/dashboardStore';
import { useUiStore } from '../state/uiStore';
import { ENTITIES, widgetDefinitions } from '../widgets/registry';
import type { Entity, Visual } from '../widgets/types';

const VISUAL_ICON: Record<Visual, typeof IconChartBar> = {
  kpi: IconHash,
  bar: IconChartBar,
  hbar: IconChartBar,
  donut: IconChartDonut,
  line: IconChartLine,
  table: IconTable,
};
const VISUAL_LABEL: Record<Visual, string> = {
  kpi: 'Number',
  bar: 'Bar chart',
  hbar: 'Bar chart',
  donut: 'Donut',
  line: 'Trend',
  table: 'Table',
};

export function WidgetCatalog() {
  const open = useUiStore((s) => s.catalogOpen);
  const setOpen = useUiStore((s) => s.setCatalogOpen);
  const addWidget = useDashboardStore((s) => s.addWidget);
  const dashboard = useCurrentDashboard();
  const [query, setQuery] = useState('');
  const [entity, setEntity] = useState<Entity | 'All'>('All');

  const onDashboard = new Set(dashboard.widgets.map((w) => w.widgetId));
  const q = query.trim().toLowerCase();
  const visible = widgetDefinitions.filter(
    (w) =>
      (entity === 'All' || w.entity === entity) &&
      (!q || w.title.toLowerCase().includes(q) || w.description.toLowerCase().includes(q)),
  );

  return (
    <Drawer
      opened={open}
      onClose={() => setOpen(false)}
      position="right"
      size={440}
      title="Add widget"
      styles={{ title: { fontWeight: 700, fontSize: 18 } }}
      scrollAreaComponent={ScrollArea.Autosize}
    >
      <Stack gap="sm">
        <TextInput
          placeholder="Search widgets"
          leftSection={<IconSearch size={14} />}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
        <Chip.Group value={entity} onChange={(v) => setEntity(v as Entity | 'All')}>
          <Group gap={6}>
            {(['All', ...ENTITIES] as const).map((e) => (
              <Chip key={e} value={e} size="xs" variant="light">
                {e}
              </Chip>
            ))}
          </Group>
        </Chip.Group>

        {ENTITIES.filter((e) => visible.some((w) => w.entity === e)).map((e) => (
          <Stack key={e} gap={8} mt="xs">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">
              {e}
            </Text>
            {visible
              .filter((w) => w.entity === e)
              .map((w) => {
                const Icon = VISUAL_ICON[w.visual];
                const added = onDashboard.has(w.id);
                return (
                  <Card key={w.id} withBorder padding="sm" radius="md">
                    <Group wrap="nowrap" align="flex-start" gap="sm">
                      <ThemeIcon variant="light" size="lg" radius="md">
                        <Icon size={18} />
                      </ThemeIcon>
                      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                        <Group gap={6}>
                          <Text size="sm" fw={600}>
                            {w.title}
                          </Text>
                          <Badge size="xs" variant="default" tt="none">
                            {VISUAL_LABEL[w.visual]}
                          </Badge>
                        </Group>
                        <Text size="xs" c="dimmed">
                          {w.description}
                        </Text>
                      </Stack>
                      <Button
                        size="xs"
                        variant={added ? 'default' : 'light'}
                        leftSection={added ? <IconCheck size={14} /> : <IconPlus size={14} />}
                        disabled={added}
                        onClick={() => addWidget(w.id)}
                      >
                        {added ? 'Added' : 'Add'}
                      </Button>
                    </Group>
                  </Card>
                );
              })}
          </Stack>
        ))}
        {visible.length === 0 && (
          <Text size="sm" c="dimmed" ta="center" py="lg">
            No widgets match your search.
          </Text>
        )}
      </Stack>
    </Drawer>
  );
}
