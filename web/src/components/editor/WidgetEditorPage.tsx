import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Center,
  Code,
  CopyButton,
  Grid,
  Group,
  Loader,
  Modal,
  NumberInput,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconDatabaseExport,
  IconDeviceFloppy,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import {
  fetchEditChangeset,
  fetchEditPreview,
  saveWidgetEdit,
  useEditableWidget,
  useEditorOptions,
  type EditPreview,
  type EditorOptions,
  type StatusBand,
  type WidgetEdit,
} from '../../api/editorApi';
import { useDashboardStore } from '../../state/dashboardStore';
import { useUiStore } from '../../state/uiStore';
import type { Status, ValueFormat, Visual, WidgetData } from '../../widgets/types';
import { DataTable } from '../DataTable';
import { WidgetVisual } from '../WidgetBody';
import { fitsData, unsuitable } from '../../widgets/visualRules';
import { ColumnsEditor } from './ColumnsEditor';
import { fieldIds } from './fieldIds';

type DataKind = WidgetData['kind'];

/** What the widget query must return, by the visual's kind of data. */
const QUERY_HINT: Record<DataKind, string> = {
  kpi: 'One row: the number to show, then an optional caption.',
  category: 'One row per category, in the order to show: its label, then its number.',
  series: "One row per period, oldest first: its label (such as 'Jan 26'), then its number.",
  table: 'The rows to show. Pick which of its columns the table shows below.',
};

/** The widget editor: changes a widget that comes with the app, SQL included, with a live preview. Widget admin only. */
export function WidgetEditorPage() {
  const widgetId = useUiStore((s) => s.editingWidgetId);
  const setPage = useUiStore((s) => s.setPage);
  const options = useEditorOptions();
  const widget = useEditableWidget(widgetId ?? '');

  const error = options.error ?? widget.error;
  if (!widgetId || error) {
    return (
      <Stack id="editor-page" gap="md">
        <Alert id="editor-load-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
          Could not open the widget: {error?.message ?? 'no widget was picked'}
        </Alert>
        <Group id="editor-load-error-actions">
          <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => setPage('dashboard')}>
            Back to dashboard
          </Button>
        </Group>
      </Stack>
    );
  }
  if (!options.data || !widget.data) {
    return (
      <Center id="editor-loading" mih="40vh">
        <Loader type="dots" />
      </Center>
    );
  }
  return <Editor key={widgetId} widgetId={widgetId} options={options.data} initial={widget.data} />;
}

function Editor({ widgetId, options, initial }: { widgetId: string; options: EditorOptions; initial: WidgetEdit }) {
  const queryClient = useQueryClient();
  const reload = useDashboardStore((s) => s.reload);
  const setPage = useUiStore((s) => s.setPage);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [changesetOpen, setChangesetOpen] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const visuals = options.visuals;
  // The visual can change to any that suits the widget's kind of data (fixed by its queries); its own stays listed.
  const dataKind = visuals.find((v) => v.code === initial.visual)?.dataKind ?? 'table';
  const suitsDraft = (v: (typeof visuals)[number], d: WidgetEdit) =>
    unsuitable(v, {
      dataKind,
      additive: d.additive,
      formatPartOfWhole: options.formats.find((f) => f.code === d.valueFormat)?.partOfWhole ?? true,
      bands: d.statusBands.length,
    }) === null;
  const set = (patch: Partial<WidgetEdit>) => setDraft((d) => ({ ...d, ...patch }));

  const [debounced] = useDebouncedValue(draft, 500);
  const preview = useQuery({
    queryKey: ['editor', 'preview', debounced],
    queryFn: () => fetchEditPreview(debounced),
    retry: false,
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: () => saveWidgetEdit(widgetId, draft),
    onSuccess: async (w) => {
      setSaved(w);
      setDraft(w);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['widgets'] }),
        queryClient.invalidateQueries({ queryKey: ['widget'] }),
      ]);
      await reload();
    },
  });

  const leave = () => {
    if (dirty && !window.confirm('Leave without saving the changes to this widget?')) return;
    setPage('dashboard');
  };

  /** Values that stop adding up leave part-of-whole visuals: the first visual that still suits takes over. */
  const changeAdditive = (additive: boolean) => {
    const next = { ...draft, additive };
    const current = visuals.find((v) => v.code === draft.visual);
    const visual = current && suitsDraft(current, next) ? draft.visual : visuals.find((v) => suitsDraft(v, next))?.code;
    set({ additive, visual: visual ?? draft.visual });
  };

  const changeVisual = (visual: Visual) => {
    const kind = visuals.find((v) => v.code === visual)?.dataKind;
    set({
      visual,
      valueFormat: kind === 'table' ? null : (draft.valueFormat ?? 'number'),
    });
  };

  const canSave = dirty && !save.isPending && draft.title.trim() !== '' && draft.description.trim() !== '';

  return (
    <Stack id="editor-page" gap="md">
      <Group id="editor-title-bar" justify="space-between" align="flex-end">
        <div id="editor-heading">
          <Title order={2}>Edit widget</Title>
          <Text size="sm" c="dimmed">
            Change what <b>{saved.title}</b> shows, including its SQL. The preview runs your queries as you type (read
            only, at most 200 rows). Saving checks that both queries run and fit the visual. Export a Liquibase
            changeset to take the change to prod.
          </Text>
        </div>
        <Group id="editor-title-actions" gap="xs">
          <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={leave}>
            Back to dashboard
          </Button>
          <Button
            variant="default"
            leftSection={<IconDatabaseExport size={16} />}
            disabled={dirty}
            onClick={() => setChangesetOpen(true)}
          >
            Liquibase changeset
          </Button>
          {dirty && (
            <Button variant="subtle" onClick={() => setDraft(saved)}>
              Undo changes
            </Button>
          )}
          <Button
            leftSection={<IconDeviceFloppy size={16} />}
            disabled={!canSave}
            loading={save.isPending}
            onClick={() => save.mutate()}
          >
            Save changes
          </Button>
        </Group>
      </Group>
      {save.error && (
        <Alert id="editor-save-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
          Not saved: {save.error.message}
        </Alert>
      )}
      {save.isSuccess && !dirty && (
        <Alert id="editor-saved" color="teal" variant="light" icon={<IconCheck size={16} />}>
          Saved. Dashboards show the changed widget now.
        </Alert>
      )}

      <Grid id="editor-layout" gap="md" align="flex-start">
        <Grid.Col id="editor-form-col" span={{ base: 12, lg: 7 }}>
          <Stack id="editor-form" gap="md">
            <Section id="editor-about" title="About">
              <TextInput
                {...fieldIds('editor-title')}
                label="Title"
                maxLength={100}
                value={draft.title}
                onChange={(e) => set({ title: e.currentTarget.value })}
              />
              <Textarea
                {...fieldIds('editor-description')}
                label="Description"
                autosize
                minRows={2}
                maxLength={300}
                value={draft.description}
                onChange={(e) => set({ description: e.currentTarget.value })}
              />
              <Select
                {...fieldIds('editor-entity')}
                label="Catalog group"
                data={options.entities}
                allowDeselect={false}
                value={draft.entity}
                onChange={(v) => v && set({ entity: v })}
              />
            </Section>

            <Section id="editor-visual" title="Visual and size">
              <SimpleGrid id="editor-visual-fields" cols={2} spacing="sm">
                <Select
                  {...fieldIds('editor-visual-type')}
                  label="Visual"
                  allowDeselect={false}
                  description="Only the visuals that suit this widget's data"
                  data={visuals
                    .filter(
                      (v) =>
                        v.code === draft.visual ||
                        (suitsDraft(v, draft) && fitsData(v, preview.data?.data ?? undefined)),
                    )
                    .map((v) => ({ value: v.code, label: v.label }))}
                  value={draft.visual}
                  onChange={(v) => v && changeVisual(v as Visual)}
                />
                {dataKind !== 'table' && (
                  <Select
                    {...fieldIds('editor-value-format')}
                    label="Number format"
                    allowDeselect={false}
                    data={options.formats.map((f) => ({ value: f.code, label: f.label }))}
                    value={draft.valueFormat}
                    onChange={(v) => v && set({ valueFormat: v as ValueFormat })}
                  />
                )}
              </SimpleGrid>
              {dataKind === 'category' && (
                <Switch
                  attributes={{ root: { id: 'editor-additive' } }}
                  label="The values add up to a whole"
                  description="Allows pie, donut, treemap, waffle and Pareto. Turn off for averages, or when a record counts in several categories."
                  checked={draft.additive}
                  onChange={(e) => changeAdditive(e.currentTarget.checked)}
                />
              )}
              <SimpleGrid id="editor-size" cols={4} spacing="sm">
                {(
                  [
                    ['w', 'Width', 12],
                    ['h', 'Height', 30],
                    ['minW', 'Min. width', 12],
                    ['minH', 'Min. height', 30],
                  ] as const
                ).map(([key, label, max]) => (
                  <NumberInput
                    key={key}
                    {...fieldIds(`editor-size-${key.toLowerCase()}`)}
                    label={label}
                    min={1}
                    max={max}
                    allowDecimal={false}
                    value={draft.size[key]}
                    onChange={(v) => set({ size: { ...draft.size, [key]: typeof v === 'number' ? v : 1 } })}
                  />
                ))}
              </SimpleGrid>
              <Text size="xs" c="dimmed">
                In grid units: 12 columns across, rows of 40px. Dashboards keep their layout, but widgets smaller than
                the new minimum grow to it.
              </Text>
            </Section>

            <Section id="editor-data" title="Widget query">
              <Text size="xs" c="dimmed">
                {QUERY_HINT[dataKind]}
              </Text>
              <SqlInput id="editor-data-query" value={draft.dataQuery} onChange={(dataQuery) => set({ dataQuery })} />
              <QueryResult
                id="editor-data-result"
                columns={preview.data?.dataColumns}
                error={preview.data?.dataError}
              />
              {dataKind === 'table' && (
                <ColumnsEditor
                  idPrefix="editor-table-columns"
                  columns={draft.tableColumns}
                  onChange={(tableColumns) => set({ tableColumns })}
                  rowLink={draft.tableRowLink}
                  onRowLinkChange={(tableRowLink) => set({ tableRowLink })}
                  available={preview.data?.dataColumns ?? []}
                  recordViews={options.recordViews}
                  formats={options.formats}
                />
              )}
              {dataKind === 'kpi' && (
                <StatusBandsEditor
                  bands={draft.statusBands}
                  statuses={options.statuses}
                  onChange={(statusBands) => set({ statusBands })}
                />
              )}
            </Section>

            <Section id="editor-detail" title="Records behind the widget">
              <Text size="xs" c="dimmed">
                Shown in View details and in the maximized widget. <Code>:category</Code> is the bar or slice that was
                clicked, or NULL when none was, e.g. <Code>WHERE (:category IS NULL OR segment = :category)</Code>.
              </Text>
              <TextInput
                {...fieldIds('editor-detail-title')}
                label="Title"
                maxLength={100}
                value={draft.detailTitle}
                onChange={(e) => set({ detailTitle: e.currentTarget.value })}
              />
              <SqlInput
                id="editor-detail-query"
                value={draft.detailQuery}
                onChange={(detailQuery) => set({ detailQuery })}
              />
              <QueryResult
                id="editor-detail-result"
                columns={preview.data?.detailColumns}
                error={preview.data?.detailError}
              />
              <ColumnsEditor
                idPrefix="editor-detail-columns"
                columns={draft.detailColumns}
                onChange={(detailColumns) => set({ detailColumns })}
                rowLink={draft.detailRowLink}
                onRowLinkChange={(detailRowLink) => set({ detailRowLink })}
                available={preview.data?.detailColumns ?? []}
                recordViews={options.recordViews}
                formats={options.formats}
              />
            </Section>
          </Stack>
        </Grid.Col>

        <Grid.Col id="editor-preview-col" span={{ base: 12, lg: 5 }}>
          <EditorPreview
            draft={draft}
            dataKind={dataKind}
            visualLabel={visuals.find((v) => v.code === draft.visual)?.label}
            preview={preview.data}
            fetching={preview.isFetching}
            error={preview.error?.message}
          />
        </Grid.Col>
      </Grid>

      <ChangesetModal widgetId={widgetId} opened={changesetOpen} onClose={() => setChangesetOpen(false)} />
    </Stack>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card id={id} withBorder radius="md" padding="md">
      <Text fw={700} mb="sm">
        {title}
      </Text>
      <Stack id={`${id}-body`} gap="sm">
        {children}
      </Stack>
    </Card>
  );
}

function SqlInput({ id, value, onChange }: { id: string; value: string; onChange: (sql: string) => void }) {
  return (
    <Textarea
      {...fieldIds(id)}
      label="SQL"
      autosize
      minRows={4}
      maxRows={18}
      maxLength={4000}
      spellCheck={false}
      classNames={{ input: 'editor-sql' }}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}

/** The columns a query returns, or why it fails. */
function QueryResult({ id, columns, error }: { id: string; columns?: string[]; error?: string | null }) {
  if (error) {
    return (
      <Alert id={id} color="red" variant="light" p="xs" icon={<IconAlertTriangle size={16} />}>
        <Text size="sm">{error}</Text>
      </Alert>
    );
  }
  if (!columns) return null;
  return (
    <Text id={id} size="xs" c="dimmed">
      Returns: {columns.join(', ') || 'no columns'}
    </Text>
  );
}

function StatusBandsEditor({
  bands,
  statuses,
  onChange,
}: {
  bands: StatusBand[];
  statuses: EditorOptions['statuses'];
  onChange: (bands: StatusBand[]) => void;
}) {
  const change = (i: number, patch: Partial<StatusBand>) =>
    onChange(bands.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  return (
    <Stack id="editor-bands" gap="xs">
      <Text size="sm" fw={600}>
        Status by value
      </Text>
      <Text size="xs" c="dimmed">
        The band with the highest "from" at or below the value applies. Leave "from" empty for the lowest band.
      </Text>
      {bands.map((b, i) => (
        <Group key={i} id={`editor-band-${i + 1}`} gap="xs" align="flex-end" wrap="nowrap">
          <NumberInput
            {...fieldIds(`editor-band-${i + 1}-from`)}
            size="xs"
            label="From"
            placeholder="No lower bound"
            allowDecimal={false}
            value={b.fromValue ?? ''}
            onChange={(v) => change(i, { fromValue: typeof v === 'number' ? v : null })}
            style={{ flex: 1 }}
          />
          <Select
            {...fieldIds(`editor-band-${i + 1}-status`)}
            size="xs"
            label="Status"
            allowDeselect={false}
            data={statuses.map((s) => ({ value: s.code, label: s.label }))}
            value={b.status}
            onChange={(v) => v && change(i, { status: v as Status })}
            style={{ flex: 1 }}
          />
          <TextInput
            {...fieldIds(`editor-band-${i + 1}-label`)}
            size="xs"
            label="Label"
            maxLength={60}
            value={b.label}
            onChange={(e) => change(i, { label: e.currentTarget.value })}
            style={{ flex: 2 }}
          />
          <ActionIcon
            variant="subtle"
            color="red"
            mb={4}
            onClick={() => onChange(bands.filter((_, j) => j !== i))}
            aria-label="Remove band"
          >
            <IconTrash size={14} />
          </ActionIcon>
        </Group>
      ))}
      <Group id="editor-bands-add">
        <Button
          size="xs"
          variant="light"
          leftSection={<IconPlus size={14} />}
          onClick={() => onChange([...bands, { fromValue: null, status: 'good', label: '' }])}
        >
          Add band
        </Button>
      </Group>
    </Stack>
  );
}

function EditorPreview({
  draft,
  dataKind,
  visualLabel,
  preview,
  fetching,
  error,
}: {
  draft: WidgetEdit;
  dataKind: DataKind;
  visualLabel?: string;
  preview?: EditPreview;
  fetching: boolean;
  error?: string;
}) {
  // The preview may still be for the visual before a change; draw it only once it fits the current one.
  const data = preview?.data?.kind === dataKind ? preview.data : undefined;
  return (
    <Card id="editor-preview" withBorder radius="md" padding="md" className="builder-preview">
      <Group id="editor-preview-header" justify="space-between" wrap="nowrap" mb="xs">
        <Text fw={700} truncate>
          {draft.title || 'Untitled widget'}
        </Text>
        <Group id="editor-preview-badges" gap={6} wrap="nowrap">
          {fetching && <Loader size={14} />}
          <Badge id="editor-preview-visual" size="sm" variant="default" tt="none">
            {visualLabel}
          </Badge>
        </Group>
      </Group>
      <Box id="editor-preview-body" h={data?.kind === 'kpi' ? 150 : 320}>
        {error || preview?.dataError ? (
          <Center id="editor-preview-message" h="100%">
            <Text size="sm" c="dimmed" ta="center">
              {error ?? 'Fix the widget query to see the widget.'}
            </Text>
          </Center>
        ) : data ? (
          <WidgetVisual idPrefix="editor-preview-body" visual={draft.visual} data={data} />
        ) : (
          <Center id="editor-preview-loading" h="100%">
            <Loader size="sm" type="dots" />
          </Center>
        )}
      </Box>
      <Stack id="editor-preview-records" gap={4} mt="md">
        <Text size="xs" fw={700} c="dimmed" tt="uppercase">
          {draft.detailTitle || 'Records'}
          {preview?.detail &&
            ` · ${preview.detailRowCount}${preview.detailRowCount >= 200 ? '+' : ''} records` +
              (preview.detailRowCount > preview.detail.rows.length
                ? `, first ${preview.detail.rows.length} shown`
                : '')}
        </Text>
        {preview?.detail ? (
          <Box id="editor-preview-records-scroll" mah={360} style={{ overflow: 'auto' }}>
            <DataTable
              idPrefix="editor-preview-records"
              columns={preview.detail.columns}
              rows={preview.detail.rows}
              rowLink={preview.detail.rowLink}
            />
          </Box>
        ) : (
          preview?.detailError && (
            <Text size="sm" c="dimmed">
              Fix the records query to see them.
            </Text>
          )
        )}
      </Stack>
    </Card>
  );
}

function ChangesetModal({ widgetId, opened, onClose }: { widgetId: string; opened: boolean; onClose: () => void }) {
  const changeset = useQuery({
    queryKey: ['editor', 'changeset', widgetId],
    queryFn: () => fetchEditChangeset(widgetId),
    enabled: opened,
    gcTime: 0,
  });
  return (
    <Modal id="editor-changeset-modal" opened={opened} onClose={onClose} title="Liquibase changeset" size="xl">
      <Stack id="editor-changeset" gap="sm">
        <Text size="sm">
          Save this as a new file under <Code>api/src/main/resources/db/changelog/common/data/</Code> and add it at the
          end of <Code>db.changelog-master.yaml</Code>. It makes the widget in that database the same as here.
        </Text>
        {changeset.error && (
          <Text size="sm" c="red">
            {changeset.error.message}
          </Text>
        )}
        {changeset.data ? (
          <>
            <ScrollArea.Autosize id="editor-changeset-scroll" mah="55vh">
              <Code block className="builder-sql">
                {changeset.data}
              </Code>
            </ScrollArea.Autosize>
            <Group id="editor-changeset-actions" justify="flex-end">
              <CopyButton value={changeset.data}>
                {({ copied, copy }) => (
                  <Button
                    variant={copied ? 'light' : 'filled'}
                    leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                    onClick={copy}
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                )}
              </CopyButton>
            </Group>
          </>
        ) : (
          !changeset.error && <Loader size="sm" type="dots" />
        )}
      </Stack>
    </Modal>
  );
}
