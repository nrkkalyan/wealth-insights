import { Button, Group, Pagination, ScrollArea, Table, Text, TextInput, Tooltip, UnstyledButton } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconArrowsHorizontal, IconArrowsSort, IconSearch } from '@tabler/icons-react';
import {
  columnFilteringFeature,
  columnResizingFeature,
  columnSizingFeature,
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
import { useEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent, type TouchEvent } from 'react';
import { formatValue, isNumericFormat } from '../lib/format';
import { useUiStore } from '../state/uiStore';
import type { ColumnLink, ColumnSpec, Row } from '../widgets/types';
import { RecordLink } from './RecordLink';

const features = tableFeatures({
  columnFilteringFeature,
  columnSizingFeature,
  columnResizingFeature,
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

const MIN_WIDTH = 48;
const KEY_STEP = 16;

/**
 * Column widths a user set, per table (its id prefix and columns), for as long as the page is open: they survive
 * switching screens, closing a panel or reloading a widget's data, not a page reload.
 */
const savedWidths = new Map<string, Record<string, number>>();

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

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
  const widthsKey = `${idPrefix}|${columns.map((c) => c.key).join(',')}`;
  const tableRef = useRef<HTMLTableElement>(null);

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: () => true,
    enableColumnResizing: true,
    columnResizeMode: 'onChange',
    defaultColumn: { minSize: MIN_WIDTH },
    initialState: {
      pagination: { pageIndex: 0, pageSize: interactive ? pageSize : 1000 },
      columnSizing: savedWidths.get(widthsKey) ?? {},
    },
  });

  // Until a column is resized the browser sizes the columns to their content; after that every column has a width.
  const sizing = table.state.columnSizing;
  const sized = Object.keys(sizing).length > 0;
  const resizing = table.state.columnResizing.isResizingColumn;
  useEffect(() => {
    if (sized) savedWidths.set(widthsKey, sizing);
    else savedWidths.delete(widthsKey);
  }, [widthsKey, sizing, sized]);

  /** The width each column has on screen now. */
  const measured = () => {
    const ths = tableRef.current?.querySelectorAll<HTMLTableCellElement>('thead th') ?? [];
    return Object.fromEntries(
      table.getAllLeafColumns().map((c, i) => [c.id, Math.round(ths[i]?.getBoundingClientRect().width ?? 150)]),
    );
  };

  /** The first resize fixes every column at the width it has, so only the dragged one changes. */
  const fixWidths = () => {
    if (!sized) table.setColumnSizing(measured());
  };

  /** Fits a column to its widest header or cell (double-click on its edge). */
  const fitColumn = (columnId: string, index: number) => {
    const el = tableRef.current;
    if (!el) return;
    let widest = MIN_WIDTH;
    el.querySelectorAll<HTMLElement>(`tr > :nth-child(${index + 1})`).forEach((cell) => {
      const inner = cell.firstElementChild as HTMLElement | null;
      const style = getComputedStyle(cell);
      const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      // The content's own width: a cell that is cut off is wider inside than it looks.
      const content = inner && cell.tagName === 'TH' ? inner.scrollWidth : cell.scrollWidth - padding;
      widest = Math.max(widest, Math.ceil(content + padding + 2));
    });
    table.setColumnSizing((old) => ({ ...(sized ? old : measured()), [columnId]: widest }));
  };

  const resizeBy = (columnId: string, by: number) =>
    table.setColumnSizing((old) => {
      const base = sized ? old : measured();
      return { ...base, [columnId]: Math.max(MIN_WIDTH, (base[columnId] ?? 150) + by) };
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
          <Group id={`${idPrefix}-table-toolbar-right`} gap="sm" wrap="nowrap">
            {sized && (
              <Button
                size="compact-xs"
                variant="subtle"
                color="gray"
                leftSection={<IconArrowsHorizontal size={12} />}
                onClick={() => table.setColumnSizing({})}
              >
                Reset widths
              </Button>
            )}
            <Text size="xs" c="dimmed">
              {filtered === rows.length ? `${rows.length} rows` : `${filtered} of ${rows.length} rows`}
            </Text>
          </Group>
        </Group>
      )}
      <ScrollArea id={`${idPrefix}-table-scroll`} className="data-table-scroll" type="auto">
        <Table
          id={`${idPrefix}-table-grid`}
          ref={tableRef}
          striped
          highlightOnHover
          stickyHeader
          verticalSpacing={6}
          fz="xs"
          className={sized ? 'data-table-sized' : undefined}
          data-resizing={resizing ? true : undefined}
          style={sized ? { width: table.getTotalSize(), minWidth: 0 } : undefined}
        >
          <Table.Thead>
            {table.getHeaderGroups().map((group) => (
              <Table.Tr key={group.id}>
                {group.headers.map((header, index) => {
                  const numeric = isNumericFormat(specById.get(header.column.id)?.format);
                  const sorted = header.column.getIsSorted();
                  const SortIcon = sorted === 'asc' ? IconArrowUp : sorted === 'desc' ? IconArrowDown : IconArrowsSort;
                  const label = String(header.column.columnDef.header);
                  const startResize = (e: MouseEvent | TouchEvent) => {
                    fixWidths();
                    header.getResizeHandler()(e);
                  };
                  return (
                    <Table.Th
                      key={header.id}
                      style={{
                        textAlign: numeric ? 'right' : 'left',
                        whiteSpace: 'nowrap',
                        width: sized ? header.getSize() : undefined,
                      }}
                    >
                      <UnstyledButton
                        onClick={header.column.getToggleSortingHandler()}
                        className="th-sort"
                        data-active={!!sorted}
                        aria-label={`Sort by ${String(header.column.columnDef.header)}`}
                      >
                        <table.FlexRender header={header} />
                        <SortIcon size={12} />
                      </UnstyledButton>
                      <Tooltip
                        label="Drag to widen or narrow · double-click to fit"
                        openDelay={700}
                        disabled={!!resizing}
                      >
                        <div
                          id={`${idPrefix}-table-resize-${slug(header.column.id)}`}
                          className="col-resizer"
                          data-active={header.column.getIsResizing() || undefined}
                          role="separator"
                          aria-orientation="vertical"
                          aria-label={`Resize column ${label}`}
                          aria-valuenow={sized ? header.getSize() : undefined}
                          tabIndex={0}
                          onMouseDown={startResize}
                          onTouchStart={startResize}
                          onDoubleClick={() => fitColumn(header.column.id, index)}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e: KeyboardEvent) => {
                            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                              e.preventDefault();
                              resizeBy(header.column.id, e.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP);
                            } else if (e.key === 'Enter') {
                              fitColumn(header.column.id, index);
                            }
                          }}
                        />
                      </Tooltip>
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
                        title={sized && value != null ? formatValue(value, spec?.format) : undefined}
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
