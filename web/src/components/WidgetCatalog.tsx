import {
  ActionIcon,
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
  Tooltip,
} from '@mantine/core';
import { IconCheck, IconFlask, IconPencil, IconPlus, IconSearch } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentDashboard, useCurrentScreen, useDashboardStore } from '../state/dashboardStore';
import { setWidgetEnabled, useWidgetDefs, useWidgetEntities } from '../api/widgetApi';
import { useUiStore } from '../state/uiStore';
import { useWidgetAdmin } from '../state/useWidgetAdmin';
import type { Entity } from '../widgets/types';
import { VISUAL_ICON } from '../widgets/visualIcons';

/** Lower-case kebab form of a group name, for element ids. */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function WidgetCatalog() {
  const open = useUiStore((s) => s.catalogOpen);
  const setOpen = useUiStore((s) => s.setCatalogOpen);
  const editWidget = useUiStore((s) => s.editWidget);
  const addWidget = useDashboardStore((s) => s.addWidget);
  const dashboard = useCurrentDashboard();
  const screen = useCurrentScreen();
  const { list: widgetDefinitions } = useWidgetDefs();
  const { data: entities = [] } = useWidgetEntities();
  const admin = useWidgetAdmin();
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
      id="catalog-drawer"
      opened={open}
      onClose={() => setOpen(false)}
      position="right"
      size={440}
      title={screen ? `Add widget to “${screen.name}”` : 'Add widget'}
      styles={{ title: { fontWeight: 700, fontSize: 18 } }}
      scrollAreaComponent={ScrollArea.Autosize}
    >
      <Stack id="catalog-panel" gap="sm">
        <TextInput
          id="catalog-search"
          attributes={{ root: { id: 'catalog-search-field' } }}
          placeholder="Search widgets"
          leftSection={<IconSearch size={14} />}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
        {admin && (
          <Alert id="catalog-admin-note" variant="light" color="brand" icon={<IconFlask size={16} />} p="xs">
            <Text size="xs">
              You are an admin, and widget admin is on in this environment. Switch a widget off to hide it from every
              dashboard, or on to release it; the pencil edits it. Prod changes go through a Liquibase changeset.
            </Text>
            {toggle.error && (
              <Text size="xs" c="red" mt={4}>
                Could not switch the widget: {toggle.error.message}
              </Text>
            )}
          </Alert>
        )}
        <Chip.Group value={entity} onChange={(v) => setEntity(v as Entity | 'All')}>
          <Group id="catalog-entity-filter" gap={6}>
            {['All', ...entities].map((e) => (
              <Chip
                key={e}
                attributes={{ root: { id: `catalog-entity-${slug(e)}` } }}
                value={e}
                size="xs"
                variant="light"
              >
                {e}
              </Chip>
            ))}
          </Group>
        </Chip.Group>

        {entities
          .filter((e) => visible.some((w) => w.entity === e))
          .map((e) => (
            <Stack key={e} id={`catalog-group-${slug(e)}`} gap={8} mt="xs">
              <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                {e}
              </Text>
              {visible
                .filter((w) => w.entity === e)
                .map((w) => {
                  const Icon = VISUAL_ICON[w.visual];
                  const added = onDashboard.has(w.id);
                  const switching = toggle.isPending && toggle.variables?.id === w.id;
                  const cardId = `catalog-card-${w.id}`;
                  return (
                    <Card
                      key={w.id}
                      id={cardId}
                      withBorder
                      padding="sm"
                      radius="md"
                      className={w.enabled ? undefined : 'catalog-card-off'}
                    >
                      <Group id={`${cardId}-row`} wrap="nowrap" align="flex-start" gap="sm">
                        <ThemeIcon id={`${cardId}-icon`} variant="light" size="lg" radius="md">
                          <Icon size={18} />
                        </ThemeIcon>
                        <Stack id={`${cardId}-text`} gap={2} style={{ flex: 1, minWidth: 0 }}>
                          <Group id={`${cardId}-title`} gap={6}>
                            <Text size="sm" fw={600}>
                              {w.title}
                            </Text>
                            <Badge id={`${cardId}-visual`} size="xs" variant="default" tt="none">
                              {w.visualLabel}
                            </Badge>
                            {w.custom && (
                              <Badge id={`${cardId}-custom`} size="xs" color="teal" variant="light" tt="none">
                                Custom
                              </Badge>
                            )}
                            {!w.enabled && (
                              <Badge id={`${cardId}-off`} size="xs" color="gray" variant="filled" tt="none">
                                Off
                              </Badge>
                            )}
                          </Group>
                          <Text size="xs" c="dimmed">
                            {w.description}
                          </Text>
                        </Stack>
                        <Stack id={`${cardId}-actions`} gap={6} align="flex-end">
                          <Group id={`${cardId}-buttons`} gap={4} wrap="nowrap">
                            {admin && (
                              <Tooltip label={w.custom ? 'Edit in the widget builder' : 'Edit widget'} openDelay={300}>
                                <ActionIcon
                                  variant="subtle"
                                  color="gray"
                                  aria-label={`Edit ${w.title}`}
                                  onClick={() => editWidget(w.id, w.custom)}
                                >
                                  <IconPencil size={14} />
                                </ActionIcon>
                              </Tooltip>
                            )}
                            <Button
                              size="xs"
                              variant={added ? 'default' : 'light'}
                              leftSection={added ? <IconCheck size={14} /> : <IconPlus size={14} />}
                              disabled={added || !w.enabled}
                              onClick={() => addWidget(w)}
                            >
                              {added ? 'Added' : 'Add'}
                            </Button>
                          </Group>
                          {admin && (
                            <Switch
                              id={`${cardId}-enabled`}
                              attributes={{ root: { id: `${cardId}-enabled-switch` } }}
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
