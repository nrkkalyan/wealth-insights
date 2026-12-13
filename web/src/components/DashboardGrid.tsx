import { Button, Center, Stack, Text, Title } from '@mantine/core';
import { IconLayoutGridAdd } from '@tabler/icons-react';
import { useMemo } from 'react';
import ReactGridLayout, { useContainerWidth, verticalCompactor, type Layout } from 'react-grid-layout';
import { useCurrentDashboard, useDashboardStore } from '../state/dashboardStore';
import { useWidgetDefs } from '../api/widgetApi';
import { useUiStore } from '../state/uiStore';
import { WidgetCard } from './WidgetCard';

export function DashboardGrid() {
  const dashboard = useCurrentDashboard();
  const updateLayout = useDashboardStore((s) => s.updateLayout);
  const setCatalogOpen = useUiStore((s) => s.setCatalogOpen);
  const catalog = useWidgetDefs();
  const { width, containerRef, mounted } = useContainerWidth();

  // Merge saved positions with each widget's minimum size.
  const layout: Layout = useMemo(
    () =>
      dashboard.layout.map((item) => {
        const widgetId = dashboard.widgets.find((w) => w.instanceId === item.i)?.widgetId;
        const size = catalog.get(widgetId)?.size;
        return { ...item, minW: size?.minW, minH: size?.minH };
      }),
    [dashboard, catalog],
  );

  if (dashboard.widgets.length === 0) {
    return (
      <Center id="dashboard-empty" mih="60vh">
        <Stack id="dashboard-empty-message" align="center" gap="xs">
          <IconLayoutGridAdd size={40} stroke={1.4} color="#6f9cf0" />
          <Title order={4}>Your dashboard is empty</Title>
          <Text c="dimmed" size="sm">
            Add widgets for the customers, accounts, portfolios, holdings or instruments you want to follow.
          </Text>
          <Button mt="sm" onClick={() => setCatalogOpen(true)}>
            Add widget
          </Button>
        </Stack>
      </Center>
    );
  }

  return (
    <div id="dashboard-grid" ref={containerRef}>
      {mounted && (
        <ReactGridLayout
          // The grid has no id prop; set the id on its root element.
          innerRef={(el: HTMLDivElement | null) => {
            if (el) el.id = 'dashboard-grid-layout';
          }}
          width={width}
          layout={layout}
          gridConfig={{ cols: 12, rowHeight: 40, margin: [16, 16], containerPadding: [0, 0] }}
          dragConfig={{ enabled: true, handle: '.widget-drag-handle' }}
          resizeConfig={{ enabled: true, handles: ['se'] }}
          compactor={verticalCompactor}
          onLayoutChange={(next) => updateLayout(next)}
        >
          {dashboard.widgets.map(({ instanceId, widgetId, visual }) => {
            const def = catalog.get(widgetId);
            return (
              <div key={instanceId} id={`dashboard-widget-${instanceId}`}>
                {def ? (
                  <WidgetCard instanceId={instanceId} def={def} chosenVisual={visual ?? null} />
                ) : (
                  <div id={`widget-${instanceId}`} className="widget-card">
                    <Text p="md" size="sm" c="dimmed">
                      This widget is no longer available.
                    </Text>
                  </div>
                )}
              </div>
            );
          })}
        </ReactGridLayout>
      )}
    </div>
  );
}
