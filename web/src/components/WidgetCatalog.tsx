import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  Drawer,
  Group,
  ScrollArea,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import {
  IconChartBar,
  IconChartDonut,
  IconChartLine,
  IconCheck,
  IconFlask,
  IconHash,
  IconPlus,
  IconSearch,
  IconTable,
} from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentDashboard, useDashboardStore } from '../state/dashboardStore';
import { isWidgetAdmin, useSettings } from '../api/settingsApi';
import { setWidgetEnabled, useWidgetDefs, useWidgetEntities } from '../api/widgetApi';
import { useUiStore } from '../state/uiStore';
import type { Entity, Visual } from '../widgets/types';

const VISUAL_ICON: Record<Visual, typeof IconChartBar> = {
  kpi: IconHash,
  bar: IconChartBar,
  hbar: IconChartBar,
  donut: IconChartDonut,
  line: IconChartLine,
  table: IconTable,
};

/** Lower-case kebab form of a group name, for element ids. */
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function WidgetCatalog() {
  const open = useUiStore((s) => s.catalogOpen);
  const setOpen = useUiStore((s) => s.setCatalogOpen);
  const addWidget = useDashboardStore((s) => s.addWidget);
  const dashboard = useCurrentDashboard();
  const { list: widgetDefinitions } = useWidgetDefs();
  const { data: entities = [] } = useWidgetEntities();
  const { data: settings } = useSettings();
  const admin = isWidgetAdmin(settings);
  const reload = useDashboardStore((s) => s.reload);
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setWidgetEnabled(id, enabled),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['widgets'] });
      await reload();
    },
  });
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
      <Stack id="catalog-panel" gap="sm">
        <TextInput
          placeholder="Search widgets"
          leftSection={<IconSearch size={14} />}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
        {admin && (
          <Alert id="catalog-admin-note" variant="light" color="brand" icon={<IconFlask size={16} />} p="xs">
            <Text size="xs">
              Widget admin is on in this environment. Switch a widget off to hide it from every dashboard, or on to
              release it. Prod changes go through a Liquibase changeset.
            </Text>
            {toggle.error && (
              <Text size="xs" c="red" mt={4}>
                Could not switch the widget: {toggle.error.message}
              </Text>
            )}
          </Alert>
        )}
        <Chip.Group value={entity} onChange={(v) => setEntity(v as Entity | 'All')}>
          <Group gap={6}>
            {['All', ...entities].map((e) => (
              <Chip key={e} value={e} size="xs" variant="light">
                {e}
              </Chip>
            ))}
          </Group>
        </Chip.Group>

        {entities.filter((e) => visible.some((w) => w.entity === e)).map((e) => (
          <Stack key={e} id={`catalog-group-${slug(e)}`} gap={8} mt="xs">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">
              {e}
            </Text>
            {visible
              .filter((w) => w.entity === e)
              .map((w) => {
                const Icon = VISUAL_ICON[w.visual] ?? IconChartBar;
                const added = onDashboard.has(w.id);
                const switching = toggle.isPending && toggle.variables?.id === w.id;
                return (
                  <Card key={w.id} withBorder padding="sm" radius="md" className={w.enabled ? undefined : 'catalog-card-off'}>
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
                            {w.visualLabel}
                          </Badge>
                          {!w.enabled && (
                            <Badge size="xs" color="gray" variant="filled" tt="none">
                              Off
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" c="dimmed">
                          {w.description}
                        </Text>
                      </Stack>
                      <Stack gap={6} align="flex-end">
                        <Button
                          size="xs"
                          variant={added ? 'default' : 'light'}
                          leftSection={added ? <IconCheck size={14} /> : <IconPlus size={14} />}
                          disabled={added || !w.enabled}
                          onClick={() => addWidget(w)}
                        >
                          {added ? 'Added' : 'Add'}
                        </Button>
                        {admin && (
                          <Switch
                            size="xs"
                            label={w.enabled ? 'On' : 'Off'}
                            labelPosition="left"
                            aria-label={`${w.enabled ? 'Disable' : 'Enable'} ${w.title}`}
                            checked={w.enabled}
                            disabled={switching}
                            onChange={(e) => toggle.mutate({ id: w.id, enabled: e.currentTarget.checked })}
                          />
                        )}
                      </Stack>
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
