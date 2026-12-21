import { ActionIcon, Badge, Group, Menu, Text, Tooltip } from '@mantine/core';
import {
  IconArrowsMaximize,
  IconCheck,
  IconChartDots3,
  IconDots,
  IconGripVertical,
  IconListDetails,
  IconPencil,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useWidgetData, useWidgetVisuals, widgetDataKey } from '../api/widgetApi';
import { useDashboardStore } from '../state/dashboardStore';
import { useUiStore } from '../state/uiStore';
import { useWidgetAdmin } from '../state/useWidgetAdmin';
import type { Visual, WidgetDefinition } from '../widgets/types';
import { VISUAL_ICON } from '../widgets/visualIcons';
import { offeredVisuals } from '../widgets/visualRules';
import { WidgetBody } from './WidgetBody';

interface Props {
  instanceId: string;
  def: WidgetDefinition;
  /** The visual this user shows the widget as ("Show as"), or null for the widget's own. */
  chosenVisual: Visual | null;
}

export function WidgetCard({ instanceId, def, chosenVisual }: Props) {
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const setVisual = useDashboardStore((s) => s.setVisual);
  const visualOptions = useWidgetVisuals().data ?? [];
  const { data } = useWidgetData(def.id);
  // Only visuals that suit the widget and fit its data as it is now; a chosen one that no longer fits falls back.
  const offered = offeredVisuals(visualOptions, def.visuals, def.visual, data);
  const visual = chosenVisual && offered.some((v) => v.code === chosenVisual) ? chosenVisual : def.visual;
  const shown = { ...def, visual };
  const openDetails = useUiStore((s) => s.openDetails);
  const maximize = useUiStore((s) => s.maximize);
  const editWidget = useUiStore((s) => s.editWidget);
  const admin = useWidgetAdmin();
  const queryClient = useQueryClient();
  // Instance ids are unique on the dashboard (the same widget can be added twice).
  const id = `widget-${instanceId}`;

  return (
    <div id={id} className="widget-card" data-visual={visual}>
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
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              onClick={() => maximize(def.id, visual)}
              aria-label="Maximize"
            >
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
              <Menu.Item leftSection={<IconArrowsMaximize size={14} />} onClick={() => maximize(def.id, visual)}>
                Maximize
              </Menu.Item>
              {offered.length > 1 && (
                <Menu.Sub position="left-start" offset={4}>
                  <Menu.Sub.Target>
                    <Menu.Sub.Item leftSection={<IconChartDots3 size={14} />}>Show as</Menu.Sub.Item>
                  </Menu.Sub.Target>
                  <Menu.Sub.Dropdown id={`${id}-show-as`}>
                    {offered.map((v) => {
                      const Icon = VISUAL_ICON[v.code];
                      return (
                        <Menu.Item
                          key={v.code}
                          leftSection={<Icon size={14} />}
                          rightSection={v.code === visual ? <IconCheck size={14} /> : undefined}
                          onClick={() => setVisual(instanceId, v.code === def.visual ? null : v.code)}
                        >
                          {v.label}
                          {v.code === def.visual && (
                            <Text span size="xs" c="dimmed">
                              {' '}
                              · default
                            </Text>
                          )}
                        </Menu.Item>
                      );
                    })}
                  </Menu.Sub.Dropdown>
                </Menu.Sub>
              )}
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
              <Menu.Divider id={`${id}-menu-divider`} />
              <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => removeWidget(instanceId)}>
                Remove from dashboard
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </div>
      <div id={`${id}-body`} className="widget-body">
        <WidgetBody idPrefix={`${id}-body`} def={shown} onSelect={(category) => openDetails(def.id, category)} />
      </div>
    </div>
  );
}
