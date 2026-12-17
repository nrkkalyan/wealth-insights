import { ActionIcon, Badge, Button, Group, Text, Tooltip } from '@mantine/core';
import { IconCheck, IconDeviceFloppy, IconMessageChatbot, IconPin, IconX } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { saveCustomWidget } from '../../api/builderApi';
import { fetchWidgetCatalog, useWidgetDefs } from '../../api/widgetApi';
import { useChatStore, useShownChatResult } from '../../state/chatStore';
import { useCurrentDashboard, useDashboardStore } from '../../state/dashboardStore';
import { useWidgetAdmin } from '../../state/useWidgetAdmin';
import { WidgetVisual } from '../WidgetBody';

/** The chat's answer, shown above the dashboard's widgets until it is closed or pinned. */
export function ChatResultCard() {
  const shown = useShownChatResult();
  const hide = useChatStore((s) => s.hide);
  const addWidget = useDashboardStore((s) => s.addWidget);
  const dashboard = useCurrentDashboard();
  const defs = useWidgetDefs();
  const admin = useWidgetAdmin();
  const queryClient = useQueryClient();

  const save = useMutation({
    mutationFn: async () => {
      const r = shown!.result;
      const saved = await saveCustomWidget({
        title: r.title,
        description: 'Made from a question to the assistant.',
        enabled: true,
        spec: r.spec!,
      });
      // The catalog must hold the new widget before the dashboard can show it.
      await queryClient.invalidateQueries({ queryKey: ['widgets'] });
      const def = (await fetchWidgetCatalog(admin)).find((w) => w.id === saved.id);
      if (def) addWidget(def);
    },
    onSuccess: () => hide(),
  });

  if (!shown) return null;
  const { result } = shown;
  const def = defs.get(result.widgetId);
  const pinned = !!def && dashboard.widgets.some((w) => w.widgetId === def.id);
  const id = 'chat-result';

  return (
    <div id={id} className="widget-card chat-result" data-visual={result.visual}>
      <div id={`${id}-header`} className="widget-header">
        <Group id={`${id}-title`} gap={8} wrap="nowrap" miw={0}>
          <IconMessageChatbot size={16} color="#0000a0" />
          <Text size="sm" fw={700} truncate>
            {result.title}
          </Text>
          <Badge id={`${id}-badge`} size="xs" variant="light" tt="none">
            From the assistant
          </Badge>
        </Group>
        <Group id={`${id}-actions`} gap={6} wrap="nowrap">
          {def ? (
            <Button
              size="compact-xs"
              variant="light"
              leftSection={pinned ? <IconCheck size={12} /> : <IconPin size={12} />}
              disabled={pinned}
              onClick={() => {
                addWidget(def);
                hide();
              }}
            >
              {pinned ? 'On your dashboard' : 'Pin to dashboard'}
            </Button>
          ) : (
            result.spec &&
            admin && (
              <Tooltip label="Adds it to the widget catalog, and to your dashboard" openDelay={400}>
                <Button
                  size="compact-xs"
                  variant="light"
                  leftSection={<IconDeviceFloppy size={12} />}
                  loading={save.isPending}
                  onClick={() => save.mutate()}
                >
                  Save as widget
                </Button>
              </Tooltip>
            )
          )}
          <Tooltip label="Close" openDelay={400}>
            <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Close the result" onClick={hide}>
              <IconX size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </div>
      {save.isError && (
        <Text size="xs" c="red" px="md">
          Could not save it: {save.error.message}
        </Text>
      )}
      <div id={`${id}-body`} className="widget-body">
        <WidgetVisual idPrefix={`${id}-body`} visual={result.visual} data={result.data} />
      </div>
    </div>
  );
}
