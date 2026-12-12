import { Button, Center, Loader, Stack, Text } from '@mantine/core';
import { useWidgetData } from '../api/widgetApi';
import type { Visual, WidgetData, WidgetDefinition } from '../widgets/types';
import { CategoryBarChart } from './charts/CategoryBarChart';
import { DonutChart } from './charts/DonutChart';
import { KpiTile } from './charts/KpiTile';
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
    case 'kpi':
      return <KpiTile idPrefix={idPrefix} {...data} large={large} />;
    case 'category':
      return visual === 'donut' ? (
        <DonutChart idPrefix={idPrefix} items={data.items} format={data.format} onSelect={onSelect} />
      ) : (
        <CategoryBarChart
          idPrefix={idPrefix}
          items={data.items}
          format={data.format}
          horizontal={visual === 'hbar'}
          onSelect={onSelect}
        />
      );
    case 'series':
      return <TrendLineChart idPrefix={idPrefix} points={data.points} format={data.format} />;
    case 'table':
      return <DataTable idPrefix={idPrefix} columns={data.columns} rows={data.rows} rowLink={data.rowLink} />;
  }
}
