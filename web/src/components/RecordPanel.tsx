import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Card,
  Center,
  Drawer,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react';
import { useRecordView } from '../api/recordApi';
import { formatValue } from '../lib/format';
import { useUiStore, type RecordTarget } from '../state/uiStore';
import { DataTable } from './DataTable';
import { RecordLink } from './RecordLink';
import { WidgetVisual } from './WidgetBody';

/** Lower-case kebab form of a title, for element ids. */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * A customer or account in full, opened from any linked cell. It sits on top of the details panel and the maximized
 * view; links inside it open the next record on top, and Back returns to the previous one.
 */
export function RecordPanel() {
  const records = useUiStore((s) => s.records);
  const closeRecords = useUiStore((s) => s.closeRecords);
  const top = records.at(-1);

  return (
    <Drawer
      id="record-drawer"
      opened={!!top}
      onClose={closeRecords}
      position="right"
      size="min(1000px, 92vw)"
      zIndex={400}
      withCloseButton
      title={null}
    >
      {top && <RecordContent key={`${top.view}-${top.id}`} target={top} canGoBack={records.length > 1} />}
    </Drawer>
  );
}

function RecordContent({ target, canGoBack }: { target: RecordTarget; canGoBack: boolean }) {
  const backRecord = useUiStore((s) => s.backRecord);
  const { data, error, isPending } = useRecordView(target.view, target.id);

  if (error) {
    return (
      <Alert id="record-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
        Could not load {target.view} {target.id}: {error.message}
      </Alert>
    );
  }
  if (isPending) {
    return (
      <Center id="record-loading" h={300}>
        <Loader type="dots" />
      </Center>
    );
  }

  return (
    <Stack id="record-panel" gap="md">
      <Group id="record-header" gap="sm" wrap="nowrap" align="flex-start">
        {canGoBack && (
          <Tooltip label="Back">
            <ActionIcon variant="light" size="lg" aria-label="Back" onClick={backRecord}>
              <IconArrowLeft size={18} />
            </ActionIcon>
          </Tooltip>
        )}
        <div id="record-title">
          <Group id="record-title-line" gap="xs">
            <Title order={3}>{data.title}</Title>
            <Badge id="record-entity" size="sm" variant="light" tt="none" className="entity-badge">
              {data.entity}
            </Badge>
          </Group>
          {data.subtitle && (
            <Text size="sm" c="dimmed">
              {data.subtitle}
            </Text>
          )}
        </div>
      </Group>

      <Card id="record-fields" withBorder radius="md" padding="md">
        <SimpleGrid id="record-fields-grid" cols={{ base: 2, sm: 3, md: 4 }} spacing="md" verticalSpacing="sm">
          {data.fields.map((f) => {
            const text = formatValue(data.record[f.key], f.format);
            return (
              <div key={f.key} id={`record-field-${slug(f.key)}`}>
                <Text size="xs" c="dimmed">
                  {f.header}
                </Text>
                <Text size="sm" fw={600}>
                  {f.link ? (
                    <RecordLink link={f.link} id={data.record[f.link.key]}>
                      {text}
                    </RecordLink>
                  ) : (
                    text
                  )}
                </Text>
              </div>
            );
          })}
        </SimpleGrid>
      </Card>

      {data.sections.map((s) => {
        const sectionId = `record-section-${slug(s.title)}`;
        return (
          <Card key={s.title} id={sectionId} withBorder radius="md" padding="md">
            <Text fw={700} mb="xs">
              {s.title}
            </Text>
            {s.data.kind === 'table' ? (
              s.data.rows.length === 0 ? (
                <Text size="sm" c="dimmed">
                  None
                </Text>
              ) : (
                <DataTable
                  idPrefix={sectionId}
                  columns={s.data.columns}
                  rows={s.data.rows}
                  rowLink={s.data.rowLink}
                  interactive={s.data.rows.length > 10}
                  pageSize={10}
                />
              )
            ) : s.data.kind === 'category' && s.data.items.length === 0 ? (
              <Text size="sm" c="dimmed">
                Nothing to show
              </Text>
            ) : (
              <Box id={`${sectionId}-visual`} h={s.data.kind === 'kpi' ? 120 : 260}>
                <WidgetVisual idPrefix={`${sectionId}-visual`} visual={s.visual} data={s.data} />
              </Box>
            )}
          </Card>
        );
      })}
    </Stack>
  );
}
