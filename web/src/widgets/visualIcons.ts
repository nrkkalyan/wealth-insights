import { IconChartBar, IconChartDonut, IconChartLine, IconHash, IconTable } from '@tabler/icons-react';
import type { Visual } from './types';

/** Icon of each visual in the catalog and the widget builder. hbar is drawn rotated where that matters. */
export const VISUAL_ICON: Record<Visual, typeof IconChartBar> = {
  kpi: IconHash,
  bar: IconChartBar,
  hbar: IconChartBar,
  donut: IconChartDonut,
  line: IconChartLine,
  table: IconTable,
};
