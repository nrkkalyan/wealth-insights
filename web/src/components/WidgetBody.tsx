import { Button, Center, Loader, Stack, Text } from '@mantine/core';
import { useWidgetData } from '../api/widgetApi';
import type { Visual, WidgetData, WidgetDefinition } from '../widgets/types';
import { CategoryBarChart } from './charts/CategoryBarChart';
import { DonutChart } from './charts/DonutChart';
import { KpiTile } from './charts/KpiTile';
import { BulletChart, GaugeChart } from './charts/KpiScaleChart';
import { ParetoChart } from './charts/ParetoChart';
import { WaffleChart } from './charts/WaffleChart';
import { TreemapChart } from './charts/TreemapChart';
import { TrendLineChart } from './charts/TrendLineChart';
import { DataTable } from './DataTable';

interface Props {
  /** Start of every element id in the body; the same widget can be drawn twice on a page (card and maximized). */
  idPrefix: string;
  def: WidgetDefinition;
  large?: boolean;
  onSelect?: (category: string) => void;
}

/** Loads a widget's data and draws it with the matching visual. */
export function WidgetBody({ idPrefix, def, large, onSelect }: Props) {
  const { data, isPending, isError, refetch } = useWidgetData(def.id);

  if (isPending) {
    return (
      <Center id={`${idPrefix}-loading`} h="100%">
        <Loader size="sm" type="dots" />
      </Center>
    );
  }
  if (isError) {
    return (
      <Center id={`${idPrefix}-error`} h="100%">
        <Stack id={`${idPrefix}-error-message`} gap={4} align="center">
          <Text size="sm" c="dimmed">
            Could not load this widget.
          </Text>
          <Button size="xs" variant="subtle" onClick={() => refetch()}>
            Try again
          </Button>
        </Stack>
      </Center>
    );
  }

  return <WidgetVisual idPrefix={idPrefix} visual={def.visual} data={data} large={large} onSelect={onSelect} />;
}

/** Draws widget data with the matching visual. Also used by the widget builder's preview. */
export function WidgetVisual({
  idPrefix,
  visual,
  data,
  large,
  onSelect,
}: {
  idPrefix: string;
  visual: Visual;
  data: WidgetData;
  large?: boolean;
  onSelect?: (category: string) => void;
}) {
  switch (data.kind) {
    case 'kpi': {
      const { kind: _kind, bands, ...kpi } = data;
      void _kind;
      // Gauge and bullet need the KPI's status bands; without them the number is shown.
      if ((visual === 'gauge' || visual === 'bullet') && bands && bands.length >= 2) {
        const Scale = visual === 'gauge' ? GaugeChart : BulletChart;
        return <Scale idPrefix={idPrefix} {...kpi} bands={bands} large={large} />;
      }
      return <KpiTile idPrefix={idPrefix} {...kpi} large={large} />;
    }
    case 'category': {
      const props = { idPrefix, items: data.items, format: data.format, onSelect };
      switch (visual) {
        case 'donut':
          return <DonutChart {...props} />;
        case 'pie':
          return <DonutChart {...props} hole={false} />;
        case 'treemap':
          return <TreemapChart {...props} />;
        case 'waffle':
          return <WaffleChart {...props} />;
        case 'pareto':
          return <ParetoChart {...props} />;
        default:
          return <CategoryBarChart {...props} horizontal={visual === 'hbar'} lollipop={visual === 'lollipop'} />;
      }
    }
    case 'series':
      return (
        <TrendLineChart
          idPrefix={idPrefix}
          points={data.points}
          format={data.format}
          shape={visual === 'area' ? 'area' : visual === 'step' ? 'step' : 'line'}
        />
      );
    case 'table':
      return <DataTable idPrefix={idPrefix} columns={data.columns} rows={data.rows} rowLink={data.rowLink} />;
  }
}
