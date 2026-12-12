import { Group, Pagination, ScrollArea, Table, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconArrowsSort, IconSearch } from '@tabler/icons-react';
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { useMemo } from 'react';
import { formatValue, isNumericFormat } from '../lib/format';
import { useUiStore } from '../state/uiStore';
import type { ColumnLink, ColumnSpec, Row } from '../widgets/types';
import { RecordLink } from './RecordLink';

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
});

const helper = createColumnHelper<typeof features, Row>();

interface Props {
  /** Start of every element id in the table; several tables can be on one page. */
  idPrefix: string;
  columns: ColumnSpec[];
  rows: Row[];
  /** Show a search box and pager (details views). Compact widget tables hide them. */
  interactive?: boolean;
  pageSize?: number;
  /** A click anywhere on a row opens this record view; cells linking to the same view then show plain text. */
  rowLink?: ColumnLink;
}

export function DataTable({ idPrefix, columns, rows, interactive = false, pageSize = 25, rowLink }: Props) {
  const openRecord = useUiStore((s) => s.openRecord);
  const columnDefs = useMemo(
    () =>
      helper.columns(
        columns.map((spec) =>
          helper.accessor((row) => row[spec.key], {
            id: spec.key,
            header: spec.header,
            sortFn: isNumericFormat(spec.format) ? 'basic' : 'alphanumeric',
            sortDescFirst: isNumericFormat(spec.format),
            cell: (info) => {
              const text = formatValue(info.getValue(), spec.format);
              return spec.link && spec.link.view !== rowLink?.view ? (
                <RecordLink link={spec.link} id={info.row.original[spec.link.key]}>
                  {text}
                </RecordLink>
              ) : (
                text
              );
            },
          }),
        ),
      ),
    [columns, rowLink?.view],
  );
  const specById = useMemo(() => new Map(columns.map((c) => [c.key, c])), [columns]);

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: () => true,
    initialState: { pagination: { pageIndex: 0, pageSize: interactive ? pageSize : 1000 } },
  });

  const filtered = table.getFilteredRowModel().rows.length;
  const pageCount = table.getPageCount();
  const pageIndex = table.state.pagination.pageIndex;

  return (
    <div id={`${idPrefix}-table`} className="data-table">
      {interactive && (
        <Group id={`${idPrefix}-table-toolbar`} justify="space-between" mb="xs" wrap="nowrap">
          <TextInput
            id={`${idPrefix}-table-search`}
            attributes={{ root: { id: `${idPrefix}-table-search-field` } }}
            size="xs"
            placeholder="Search all columns"
            leftSection={<IconSearch size={14} />}
            value={(table.state.globalFilter as string | undefined) ?? ''}
            onChange={(e) => {
              table.setGlobalFilter(e.currentTarget.value);
              table.setPageIndex(0);
            }}
            w={260}
          />
          <Text size="xs" c="dimmed">
            {filtered === rows.length ? `${rows.length} rows` : `${filtered} of ${rows.length} rows`}
          </Text>
        </Group>
      )}
      <ScrollArea id={`${idPrefix}-table-scroll`} className="data-table-scroll" type="auto">
        <Table id={`${idPrefix}-table-grid`} striped highlightOnHover stickyHeader verticalSpacing={6} fz="xs">
          <Table.Thead>
            {table.getHeaderGroups().map((group) => (
              <Table.Tr key={group.id}>
                {group.headers.map((header) => {
                  const numeric = isNumericFormat(specById.get(header.column.id)?.format);
                  const sorted = header.column.getIsSorted();
                  const SortIcon = sorted === 'asc' ? IconArrowUp : sorted === 'desc' ? IconArrowDown : IconArrowsSort;
                  return (
                    <Table.Th key={header.id} style={{ textAlign: numeric ? 'right' : 'left', whiteSpace: 'nowrap' }}>
                      <UnstyledButton
                        onClick={header.column.getToggleSortingHandler()}
                        className="th-sort"
                        data-active={!!sorted}
                        aria-label={`Sort by ${String(header.column.columnDef.header)}`}
                      >
                        <table.FlexRender header={header} />
                        <SortIcon size={12} />
                      </UnstyledButton>
                    </Table.Th>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Thead>
          <Table.Tbody>
            {table.getRowModel().rows.map((row) => {
              const recordId = rowLink ? row.original[rowLink.key] : undefined;
              const open =
                rowLink && recordId != null && recordId !== ''
                  ? () => openRecord(rowLink.view, String(recordId))
                  : undefined;
              return (
                <Table.Tr
                  key={row.id}
                  className={open ? 'row-link' : undefined}
                  onClick={open}
                  onKeyDown={
                    open
                      ? (e) => {
                          if (e.key === 'Enter') open();
                        }
                      : undefined
                  }
                  tabIndex={open ? 0 : undefined}
                >
                  {row.getAllCells().map((cell) => {
                    const spec = specById.get(cell.column.id);
                    const value = cell.getValue();
                    const signed = spec?.format === 'signedCurrency' || spec?.format === 'signedPercent';
                    return (
                      <Table.Td
                        key={cell.id}
                        style={{ textAlign: isNumericFormat(spec?.format) ? 'right' : 'left', whiteSpace: 'nowrap' }}
                        className={
                          signed && typeof value === 'number' ? (value < 0 ? 'neg' : value > 0 ? 'pos' : '') : ''
                        }
                      >
                        <table.FlexRender cell={cell} />
                      </Table.Td>
                    );
                  })}
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
        {filtered === 0 && (
          <Text size="sm" c="dimmed" ta="center" py="md">
            No matching rows
          </Text>
        )}
      </ScrollArea>
      {interactive && pageCount > 1 && (
        <Group id={`${idPrefix}-table-pager`} justify="flex-end" mt="xs">
          <Pagination
            id={`${idPrefix}-table-pages`}
            size="sm"
            total={pageCount}
            value={pageIndex + 1}
            onChange={(p) => table.setPageIndex(p - 1)}
          />
        </Group>
      )}
    </div>
  );
}
