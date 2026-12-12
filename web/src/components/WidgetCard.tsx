import { ActionIcon, Badge, Group, Menu, Text, Tooltip } from '@mantine/core';
import {
  IconArrowsMaximize,
  IconDots,
  IconGripVertical,
  IconListDetails,
  IconPencil,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { isWidgetAdmin, useSettings } from '../api/settingsApi';
import { widgetDataKey } from '../api/widgetApi';
import { useDashboardStore } from '../state/dashboardStore';
import { useUiStore } from '../state/uiStore';
import type { WidgetDefinition } from '../widgets/types';
import { WidgetBody } from './WidgetBody';

interface Props {
  instanceId: string;
  def: WidgetDefinition;
}

export function WidgetCard({ instanceId, def }: Props) {
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const openDetails = useUiStore((s) => s.openDetails);
  const maximize = useUiStore((s) => s.maximize);
  const editWidget = useUiStore((s) => s.editWidget);
  const { data: settings } = useSettings();
  const admin = isWidgetAdmin(settings);
  const queryClient = useQueryClient();
  // Instance ids are unique on the dashboard (the same widget can be added twice).
  const id = `widget-${instanceId}`;

  return (
    <div id={id} className="widget-card" data-visual={def.visual}>
      <div id={`${id}-header`} className="widget-header">
        <div id={`${id}-drag-handle`} className="widget-drag-handle" title="Drag to move">
          <IconGripVertical size={14} className="grip" />
          <Text size="sm" fw={700} truncate>
            {def.title}
          </Text>
        </div>
        <Group id={`${id}-actions`} gap={2} wrap="nowrap" className="widget-actions">
          <Badge id={`${id}-entity`} size="xs" variant="default" radius="sm" className="entity-badge" tt="none">
            {def.entity}
          </Badge>
          <Tooltip label="Maximize" openDelay={400}>
            <ActionIcon variant="subtle" color="gray" size="sm" onClick={() => maximize(def.id)} aria-label="Maximize">
              <IconArrowsMaximize size={14} />
            </ActionIcon>
          </Tooltip>
          <Menu position="bottom-end" withinPortal shadow="md" width={180}>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Widget menu">
                <IconDots size={14} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown id={`${id}-menu`}>
              <Menu.Item leftSection={<IconListDetails size={14} />} onClick={() => openDetails(def.id)}>
                View details
              </Menu.Item>
              <Menu.Item leftSection={<IconArrowsMaximize size={14} />} onClick={() => maximize(def.id)}>
                Maximize
              </Menu.Item>
              {admin && (
                <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => editWidget(def.id, def.custom)}>
                  Edit widget
                </Menu.Item>
              )}
              <Menu.Item
                leftSection={<IconRefresh size={14} />}
                onClick={() => queryClient.invalidateQueries({ queryKey: widgetDataKey(def.id) })}
              >
                Refresh
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => removeWidget(instanceId)}>
                Remove from dashboard
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </div>
      <div id={`${id}-body`} className="widget-body">
        <WidgetBody idPrefix={`${id}-body`} def={def} onSelect={(category) => openDetails(def.id, category)} />
      </div>
    </div>
  );
}
