import {
  ActionIcon,
  Autocomplete,
  Box,
  Button,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react';
import { FORMAT_LABELS, type EditorOptions } from '../../api/editorApi';
import type { ColumnLink, ColumnSpec, ValueFormat } from '../../widgets/types';
import { fieldIds } from './fieldIds';

interface Props {
  /** Start of every element id in the editor; it is used twice on the page (table and records columns). */
  idPrefix: string;
  columns: ColumnSpec[];
  onChange: (columns: ColumnSpec[]) => void;
  rowLink: ColumnLink | null;
  onRowLinkChange: (link: ColumnLink | null) => void;
  /** The column keys the query returns, offered as keys; empty until the preview has run. */
  available: string[];
  recordViews: EditorOptions['recordViews'];
}

const FORMAT_OPTIONS = Object.entries(FORMAT_LABELS).map(([value, label]) => ({ value, label }));

/** "marketValue" -> "Market value": a first guess at a header. */
const headerFor = (key: string) => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The columns of a table (which query columns, their headers, formats and links) and what a row click opens. */
export function ColumnsEditor({
  idPrefix,
  columns,
  onChange,
  rowLink,
  onRowLinkChange,
  available,
  recordViews,
}: Props) {
  const viewOptions = recordViews.map((v) => ({ value: v.code, label: `${v.entity} (${v.code})` }));
  const missing = available.filter((k) => !columns.some((c) => c.key === k));

  const change = (i: number, patch: Partial<ColumnSpec>) =>
    onChange(columns.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const move = (i: number, by: number) => {
    const next = [...columns];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <Stack id={idPrefix} gap="xs">
      {columns.map((c, i) => {
        const id = `${idPrefix}-column-${i + 1}`;
        const unknown = available.length > 0 && c.key !== '' && !available.includes(c.key);
        return (
          <Box key={i} id={id} className="editor-column">
            <SimpleGrid id={`${id}-fields`} cols={3} spacing="xs">
              <Autocomplete
                {...fieldIds(`${id}-key`)}
                size="xs"
                label="Query column"
                data={available}
                value={c.key}
                error={unknown ? 'Not returned by the query' : undefined}
                onChange={(key) => change(i, { key, header: c.header || headerFor(key) })}
              />
              <TextInput
                {...fieldIds(`${id}-header`)}
                size="xs"
                label="Header"
                value={c.header}
                onChange={(e) => change(i, { header: e.currentTarget.value })}
              />
              <Select
                {...fieldIds(`${id}-format`)}
                size="xs"
                label="Format"
                placeholder="As returned"
                clearable
                data={FORMAT_OPTIONS}
                value={c.format ?? null}
                onChange={(v) => change(i, { format: (v as ValueFormat | null) ?? undefined })}
              />
            </SimpleGrid>
            <Group id={`${id}-link`} gap="xs" mt={6} align="flex-end" wrap="nowrap">
              <Select
                {...fieldIds(`${id}-link-view`)}
                size="xs"
                label="Cell opens"
                placeholder="Nothing"
                clearable
                data={viewOptions}
                value={c.link?.view ?? null}
                onChange={(view) => change(i, { link: view ? { view, key: c.link?.key ?? '' } : undefined })}
                style={{ flex: 1 }}
              />
              {c.link && (
                <Autocomplete
                  {...fieldIds(`${id}-link-key`)}
                  size="xs"
                  label="Its id is in"
                  data={available}
                  value={c.link.key}
                  onChange={(key) => change(i, { link: { view: c.link!.view, key } })}
                  style={{ flex: 1 }}
                />
              )}
              <Group id={`${id}-actions`} gap={2} wrap="nowrap">
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label="Move up"
                >
                  <IconArrowUp size={14} />
                </ActionIcon>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  disabled={i === columns.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label="Move down"
                >
                  <IconArrowDown size={14} />
                </ActionIcon>
                <ActionIcon
                  variant="subtle"
                  color="red"
                  onClick={() => onChange(columns.filter((_, j) => j !== i))}
                  aria-label="Remove column"
                >
                  <IconTrash size={14} />
                </ActionIcon>
              </Group>
            </Group>
          </Box>
        );
      })}
      {columns.length === 0 && (
        <Text size="xs" c="dimmed">
          No columns yet.
        </Text>
      )}
      <Group id={`${idPrefix}-add`} gap="xs">
        <Button
          size="xs"
          variant="light"
          leftSection={<IconPlus size={14} />}
          onClick={() =>
            onChange([...columns, { key: missing[0] ?? '', header: missing[0] ? headerFor(missing[0]) : '' }])
          }
        >
          Add column
        </Button>
        {missing.length > 0 && (
          <Tooltip label={missing.join(', ')} multiline maw={360} openDelay={300}>
            <Button
              size="xs"
              variant="subtle"
              onClick={() => onChange([...columns, ...missing.map((key) => ({ key, header: headerFor(key) }))])}
            >
              Add the {missing.length} other query column{missing.length === 1 ? '' : 's'}
            </Button>
          </Tooltip>
        )}
      </Group>
      <Group id={`${idPrefix}-row-link`} gap="xs" align="flex-end" wrap="nowrap">
        <Select
          {...fieldIds(`${idPrefix}-row-link-view`)}
          size="xs"
          label="A click on a row opens"
          placeholder="Nothing"
          clearable
          data={viewOptions}
          value={rowLink?.view ?? null}
          onChange={(view) => onRowLinkChange(view ? { view, key: rowLink?.key ?? '' } : null)}
          style={{ flex: 1 }}
        />
        {rowLink && (
          <Autocomplete
            {...fieldIds(`${idPrefix}-row-link-key`)}
            size="xs"
            label="Its id is in"
            data={available}
            value={rowLink.key}
            onChange={(key) => onRowLinkChange({ view: rowLink.view, key })}
            style={{ flex: 1 }}
          />
        )}
      </Group>
    </Stack>
  );
}
