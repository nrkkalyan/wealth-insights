import {
  IconChartArea,
  IconChartBar,
  IconChartBarPopular,
  IconChartDonut,
  IconChartHistogram,
  IconChartLine,
  IconChartPie,
  IconChartTreemap,
  IconGauge,
  IconHash,
  IconLayoutGrid,
  IconLollipop,
  IconStairs,
  IconTable,
} from '@tabler/icons-react';
import type { Visual } from './types';

/** Icon of each visual in the catalog, the widget builder and "Show as". hbar is drawn rotated where that matters. */
export const VISUAL_ICON: Record<Visual, typeof IconChartBar> = {
  kpi: IconHash,
  gauge: IconGauge,
  bullet: IconChartBarPopular,
  bar: IconChartBar,
  hbar: IconChartBar,
  lollipop: IconLollipop,
  donut: IconChartDonut,
  pie: IconChartPie,
  treemap: IconChartTreemap,
  waffle: IconLayoutGrid,
  pareto: IconChartHistogram,
  line: IconChartLine,
  area: IconChartArea,
  step: IconStairs,
  table: IconTable,
};
