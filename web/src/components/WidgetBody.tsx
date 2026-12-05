import { Button, Center, Loader, Stack, Text } from '@mantine/core';
import { useWidgetData } from '../api/widgetApi';
import type { WidgetDefinition } from '../widgets/types';
import { CategoryBarChart } from './charts/CategoryBarChart';
import { DonutChart } from './charts/DonutChart';
import { KpiTile } from './charts/KpiTile';
import { TrendLineChart } from './charts/TrendLineChart';
import { DataTable } from './DataTable';

interface Props {
  def: WidgetDefinition;
  large?: boolean;
  onSelect?: (category: string) => void;
}

/** Loads a widget's data and draws it with the matching visual. */
export function WidgetBody({ def, large, onSelect }: Props) {
  const { data, isPending, isError, refetch } = useWidgetData(def.id);

  if (isPending) {
    return (
      <Center h="100%">
        <Loader size="sm" type="dots" />
      </Center>
    );
  }
  if (isError) {
    return (
      <Center h="100%">
        <Stack gap={4} align="center">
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

  switch (data.kind) {
    case 'kpi':
      return <KpiTile {...data} large={large} />;
    case 'category':
      return def.visual === 'donut' ? (
        <DonutChart items={data.items} format={data.format} onSelect={onSelect} />
      ) : (
        <CategoryBarChart items={data.items} format={data.format} horizontal={def.visual === 'hbar'} onSelect={onSelect} />
      );
    case 'series':
      return <TrendLineChart points={data.points} format={data.format} />;
    case 'table':
      return <DataTable columns={data.columns} rows={data.rows} />;
  }
}
