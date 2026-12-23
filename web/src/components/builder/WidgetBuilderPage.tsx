import {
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
  NavLink,
  ScrollArea,
  Spoiler,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconDatabaseExport,
  IconDeviceFloppy,
  IconLayoutDashboard,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  deleteCustomWidget,
  fetchChangeset,
  fetchPreview,
  saveCustomWidget,
  useBuilderOptions,
  useCustomWidgets,
  type BuilderOptions,
  type CustomWidget,
} from '../../api/builderApi';
import { useWidgetDefs } from '../../api/widgetApi';
import { useCurrentDashboard, useCurrentScreen, useDashboardStore } from '../../state/dashboardStore';
import { useUiStore } from '../../state/uiStore';
import { VISUAL_ICON } from '../../widgets/visualIcons';
import { WidgetVisual } from '../WidgetBody';
import { BuilderForm } from './BuilderForm';
import { cleanSpec, missingChoice, newDraft, sameDraft } from './draft';

/** The widget builder: make, change and delete custom widgets, with a live preview. Widget admin only. */
export function WidgetBuilderPage() {
  const options = useBuilderOptions();

  if (options.error) {
    return (
      <Alert id="builder-load-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
        Could not load the widget builder: {options.error.message}
      </Alert>
    );
  }
  if (!options.data) {
    return (
      <Center id="builder-loading" mih="40vh">
        <Loader type="dots" />
      </Center>
    );
  }
  return <Builder options={options.data} />;
}

function Builder({ options }: { options: BuilderOptions }) {
  const queryClient = useQueryClient();
  const reload = useDashboardStore((s) => s.reload);
  const addWidget = useDashboardStore((s) => s.addWidget);
  const setPage = useUiStore((s) => s.setPage);
  const dashboard = useCurrentDashboard();
  const screen = useCurrentScreen();
  const defs = useWidgetDefs();
  const customWidgets = useCustomWidgets();
  const builderWidgetId = useUiStore((s) => s.builderWidgetId);

  // saved: the widget as stored (null for a new one); draft: as edited.
  const [saved, setSaved] = useState<CustomWidget | null>(null);
  const [draft, setDraft] = useState<CustomWidget>(() => newDraft(options));
  // A widget's Edit action sends it here: open it once the list has it.
  const [openedFromEdit, setOpenedFromEdit] = useState<string | null>(null);
  const sentHere = customWidgets.data?.find((w) => w.id === builderWidgetId);
  if (sentHere && openedFromEdit !== builderWidgetId) {
    setOpenedFromEdit(builderWidgetId);
    setSaved(sentHere);
    setDraft(sentHere);
  }
  const [changesetOpen, setChangesetOpen] = useState(false);
  const dirty = !sameDraft(draft, saved ?? newDraft(options), options);

  const open = (w: CustomWidget | null) => {
    if (dirty && !window.confirm('Discard the changes to this widget?')) return;
    setSaved(w);
    setDraft(w ?? newDraft(options));
    save.reset();
    remove.reset();
  };

  /** The catalog, the widgets' data and the dashboard may all show the changed widget. */
  const refreshEverywhere = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['widgets'] }),
      queryClient.invalidateQueries({ queryKey: ['widget'] }),
      queryClient.invalidateQueries({ queryKey: ['builder', 'widgets'] }),
    ]);
    await reload();
  };

  const save = useMutation({
    mutationFn: () => saveCustomWidget({ ...draft, spec: cleanSpec(draft.spec, options) }),
    onSuccess: async (w) => {
      setSaved(w);
      setDraft(w);
      await refreshEverywhere();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteCustomWidget(id),
    onSuccess: async () => {
      setSaved(null);
      setDraft(newDraft(options));
      await refreshEverywhere();
    },
  });

  const def = defs.get(saved?.id);
  const onDashboard = !!saved?.id && dashboard.widgets.some((w) => w.widgetId === saved.id);
  const canSave = draft.title.trim() !== '' && draft.description.trim() !== '' && dirty && !save.isPending;

  return (
    <Stack id="builder-page" gap="md">
      <Group id="builder-title-bar" justify="space-between" align="flex-end">
        <div id="builder-heading">
          <Title order={2}>Widget builder</Title>
          <Text size="sm" c="dimmed">
            Make a widget from the data you already have: pick the records, how to show them and what to calculate. The
            preview updates as you go. Custom widgets live in this environment's database; export a Liquibase changeset
            to take one to prod.
          </Text>
        </div>
      </Group>

      <Grid id="builder-layout" gap="md" align="flex-start">
        <Grid.Col id="builder-list-col" span={{ base: 12, md: 3 }}>
          <Card id="builder-list" withBorder radius="md" padding="sm">
            <Group id="builder-list-header" justify="space-between" mb="xs">
              <Text fw={700}>Custom widgets</Text>
              <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={() => open(null)}>
                New
              </Button>
            </Group>
            {customWidgets.isPending && <Loader size="xs" type="dots" />}
            {customWidgets.error && (
              <Text size="xs" c="red">
                {customWidgets.error.message}
              </Text>
            )}
            {customWidgets.data?.length === 0 && (
              <Text size="sm" c="dimmed" py="sm">
                None yet. Fill in the form to make the first one.
              </Text>
            )}
            {customWidgets.data?.map((w) => {
              const Icon = VISUAL_ICON[w.spec.visual];
              return (
                <NavLink
                  key={w.id}
                  active={w.id === saved?.id}
                  label={w.title}
                  description={w.enabled ? undefined : 'Off'}
                  leftSection={<Icon size={16} />}
                  onClick={() => open(w)}
                />
              );
            })}
            {!saved && (
              <NavLink
                active
                label={draft.title || 'New widget'}
                description="Not saved yet"
                leftSection={<IconPlus size={16} />}
              />
            )}
          </Card>
        </Grid.Col>

        <Grid.Col id="builder-form-col" span={{ base: 12, md: 5 }}>
          <Card id="builder-form" withBorder radius="md" padding="md">
            <BuilderForm options={options} draft={draft} onChange={setDraft} />
            <Stack id="builder-form-actions" gap="xs" mt="lg">
              {(save.error || remove.error) && (
                <Alert
                  id="builder-save-error"
                  color="red"
                  variant="light"
                  p="xs"
                  icon={<IconAlertTriangle size={16} />}
                >
                  <Text size="sm">{(save.error ?? remove.error)?.message}</Text>
                </Alert>
              )}
              <Group id="builder-form-buttons" justify="space-between">
                <Group id="builder-form-buttons-main" gap="xs">
                  <Button
                    leftSection={<IconDeviceFloppy size={16} />}
                    disabled={!canSave}
                    loading={save.isPending}
                    onClick={() => save.mutate()}
                  >
                    {saved ? 'Save changes' : 'Create widget'}
                  </Button>
                  {saved && dirty && (
                    <Button variant="subtle" onClick={() => setDraft(saved)}>
                      Undo changes
                    </Button>
                  )}
                </Group>
                {saved?.id && (
                  <Button
                    variant="subtle"
                    color="red"
                    leftSection={<IconTrash size={16} />}
                    loading={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete "${saved.title}"? It is taken off every dashboard.`))
                        remove.mutate(saved.id!);
                    }}
                  >
                    Delete
                  </Button>
                )}
              </Group>
              {saved?.id && (
                <Group id="builder-form-buttons-after-save" gap="xs">
                  <Button
                    size="xs"
                    variant="light"
                    leftSection={onDashboard ? <IconCheck size={14} /> : <IconLayoutDashboard size={14} />}
                    disabled={!def || !def.enabled || onDashboard || dirty}
                    onClick={() => {
                      if (!def) return;
                      addWidget(def);
                      setPage('dashboard');
                    }}
                  >
                    {onDashboard ? `On “${screen?.name ?? 'your screen'}”` : `Add to “${screen?.name ?? 'my screen'}”`}
                  </Button>
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<IconDatabaseExport size={14} />}
                    disabled={dirty}
                    onClick={() => setChangesetOpen(true)}
                  >
                    Liquibase changeset
                  </Button>
                </Group>
              )}
            </Stack>
          </Card>
        </Grid.Col>

        <Grid.Col id="builder-preview-col" span={{ base: 12, md: 4 }}>
          <BuilderPreview options={options} draft={draft} />
        </Grid.Col>
      </Grid>

      {saved?.id && (
        <ChangesetModal widgetId={saved.id} opened={changesetOpen} onClose={() => setChangesetOpen(false)} />
      )}
    </Stack>
  );
}

function BuilderPreview({ options, draft }: { options: BuilderOptions; draft: CustomWidget }) {
  const [spec] = useDebouncedValue(cleanSpec(draft.spec, options), 300);
  // A spec still missing a choice is not sent: the preview says what to pick instead.
  const missing = missingChoice(spec, options);
  const preview = useQuery({
    queryKey: ['builder', 'preview', spec],
    queryFn: () => fetchPreview(spec),
    enabled: missing == null,
    retry: false,
    placeholderData: keepPreviousData,
  });
  const visualLabel = options.visuals.find((v) => v.code === draft.spec.visual)?.label;
  const message = missing ?? (preview.isError ? preview.error.message : null);
  const data = message != null ? undefined : preview.data;

  return (
    <Card id="builder-preview" withBorder radius="md" padding="md" className="builder-preview">
      <Group id="builder-preview-header" justify="space-between" wrap="nowrap" mb="xs">
        <Text fw={700} truncate>
          {draft.title || 'Untitled widget'}
        </Text>
        <Group id="builder-preview-badges" gap={6} wrap="nowrap">
          {preview.isFetching && <Loader size={14} />}
          <Badge id="builder-preview-visual" size="sm" variant="default" tt="none">
            {visualLabel}
          </Badge>
        </Group>
      </Group>
      {draft.description && (
        <Text size="xs" c="dimmed" mb="xs">
          {draft.description}
        </Text>
      )}
      <Box id="builder-preview-body" h={data?.dataKind === 'kpi' ? 150 : 320}>
        {message != null ? (
          <Center id="builder-preview-message" h="100%">
            <Text size="sm" c="dimmed" ta="center">
              {message}
            </Text>
          </Center>
        ) : data ? (
          <WidgetVisual idPrefix="builder-preview-body" visual={draft.spec.visual} data={data.data} />
        ) : (
          <Center id="builder-preview-loading" h="100%">
            <Loader size="sm" type="dots" />
          </Center>
        )}
      </Box>
      {data && (
        <Stack id="builder-preview-sql" gap={4} mt="md">
          <Text size="xs" fw={700} c="dimmed" tt="uppercase">
            SQL written for it
          </Text>
          <Spoiler id="builder-preview-sql-text" maxHeight={60} showLabel="Show all" hideLabel="Show less">
            <Code block className="builder-sql">
              {data.sql}
            </Code>
          </Spoiler>
        </Stack>
      )}
    </Card>
  );
}

function ChangesetModal({ widgetId, opened, onClose }: { widgetId: string; opened: boolean; onClose: () => void }) {
  const changeset = useQuery({
    queryKey: ['builder', 'changeset', widgetId],
    queryFn: () => fetchChangeset(widgetId),
    enabled: opened,
    gcTime: 0,
  });
  return (
    <Modal id="builder-changeset-modal" opened={opened} onClose={onClose} title="Liquibase changeset" size="xl">
      <Stack id="builder-changeset" gap="sm">
        <Text size="sm">
          Save this as a new file under <Code>api/src/main/resources/db/changelog/common/data/</Code> and add it at the
          end of <Code>db.changelog-master.yaml</Code>. The widget arrives switched off; release it with the{' '}
          <Code>UPDATE</Code> in the comment.
        </Text>
        {changeset.error && (
          <Text size="sm" c="red">
            {changeset.error.message}
          </Text>
        )}
        {changeset.data ? (
          <>
            <ScrollArea.Autosize id="builder-changeset-scroll" mah="55vh">
              <Code block className="builder-sql">
                {changeset.data}
              </Code>
            </ScrollArea.Autosize>
            <Group id="builder-changeset-actions" justify="flex-end">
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
