import { ActionIcon, Alert, Button, Group, Menu, Modal, Stack, Tabs, Text, TextInput, Tooltip } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconDots,
  IconPencil,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { useCurrentDashboard, useCurrentScreen, useDashboardStore, type Screen } from '../state/dashboardStore';

const MAX_SCREENS = 20;
const MAX_NAME = 40;

type Dialog = { kind: 'new' } | { kind: 'rename'; screen: Screen } | { kind: 'delete'; screen: Screen } | null;

/**
 * The user's screens as tabs above the dashboard: click to open one, double-click to rename it. The menu next to the
 * tabs renames, moves or deletes the open screen; "New screen" adds an empty one.
 */
export function ScreenTabs() {
  const screens = useDashboardStore((s) => s.screens);
  const screenId = useDashboardStore((s) => s.screenId);
  const selectScreen = useDashboardStore((s) => s.selectScreen);
  const moveScreen = useDashboardStore((s) => s.moveScreen);
  const current = useCurrentScreen();
  const [dialog, setDialog] = useState<Dialog>(null);

  if (!screens) return null;
  const index = current ? screens.indexOf(current) : -1;

  return (
    <Group id="screen-tabs" justify="space-between" align="flex-end" wrap="nowrap" mb="md" gap="sm">
      <Tabs
        id="screen-tabs-tabs"
        value={screenId == null ? null : String(screenId)}
        onChange={(value) => value && void selectScreen(Number(value))}
        variant="outline"
        className="screen-tabs"
        activateTabWithKeyboard={false}
      >
        <Tabs.List id="screen-tabs-list">
          {screens.map((s) => (
            <Tooltip key={s.id} label="Double-click to rename" openDelay={800}>
              <Tabs.Tab value={String(s.id)} onDoubleClick={() => setDialog({ kind: 'rename', screen: s })}>
                {s.name}
              </Tabs.Tab>
            </Tooltip>
          ))}
        </Tabs.List>
      </Tabs>

      <Group id="screen-tabs-actions" gap={6} wrap="nowrap" className="screen-tabs-actions">
        {current && (
          <Menu position="bottom-end" shadow="md" width={200}>
            <Menu.Target>
              <Tooltip label={`Options for "${current.name}"`}>
                <ActionIcon variant="subtle" color="gray" aria-label={`Options for ${current.name}`}>
                  <IconDots size={18} />
                </ActionIcon>
              </Tooltip>
            </Menu.Target>
            <Menu.Dropdown id="screen-tabs-menu">
              <Menu.Label id="screen-tabs-menu-label">{current.name}</Menu.Label>
              <Menu.Item
                leftSection={<IconPencil size={14} />}
                onClick={() => setDialog({ kind: 'rename', screen: current })}
              >
                Rename
              </Menu.Item>
              <Menu.Item
                leftSection={<IconArrowLeft size={14} />}
                disabled={index <= 0}
                onClick={() => void moveScreen(current.id, -1)}
              >
                Move left
              </Menu.Item>
              <Menu.Item
                leftSection={<IconArrowRight size={14} />}
                disabled={index < 0 || index >= screens.length - 1}
                onClick={() => void moveScreen(current.id, 1)}
              >
                Move right
              </Menu.Item>
              <Menu.Divider id="screen-tabs-menu-divider" />
              <Menu.Item
                color="red"
                leftSection={<IconTrash size={14} />}
                disabled={screens.length <= 1}
                onClick={() => setDialog({ kind: 'delete', screen: current })}
              >
                Delete
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        )}
        <Button
          variant="light"
          size="xs"
          leftSection={<IconPlus size={14} />}
          disabled={screens.length >= MAX_SCREENS}
          onClick={() => setDialog({ kind: 'new' })}
        >
          New screen
        </Button>
      </Group>

      <ScreenNameModal dialog={dialog} screens={screens} onClose={() => setDialog(null)} />
      <DeleteScreenModal dialog={dialog} onClose={() => setDialog(null)} />
    </Group>
  );
}

/** The first "Screen n" no screen is called yet. */
function freeName(screens: Screen[]) {
  for (let n = screens.length + 1; ; n++) {
    const name = `Screen ${n}`;
    if (!screens.some((s) => s.name.toLowerCase() === name.toLowerCase())) return name;
  }
}

function ScreenNameModal({ dialog, screens, onClose }: { dialog: Dialog; screens: Screen[]; onClose: () => void }) {
  const opened = dialog?.kind === 'new' || dialog?.kind === 'rename';
  return (
    <Modal
      id="screen-name-dialog"
      opened={opened}
      onClose={onClose}
      title={dialog?.kind === 'rename' ? 'Rename screen' : 'New screen'}
      styles={{ title: { fontWeight: 700 } }}
    >
      {/* Mounted only while open, so each opening starts from the current name. */}
      {opened && (
        <ScreenNameForm
          screen={dialog.kind === 'rename' ? dialog.screen : undefined}
          suggested={freeName(screens)}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function ScreenNameForm({ screen, suggested, onClose }: { screen?: Screen; suggested: string; onClose: () => void }) {
  const createScreen = useDashboardStore((s) => s.createScreen);
  const renameScreen = useDashboardStore((s) => s.renameScreen);
  const [name, setName] = useState(screen?.name ?? suggested);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (screen) await renameScreen(screen.id, name);
      else await createScreen(name);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form id="screen-name-form" onSubmit={(e) => void submit(e)}>
      <Stack id="screen-name-fields" gap="md">
        <TextInput
          attributes={{ root: { id: 'screen-name-field' } }}
          label="Name"
          description={screen ? undefined : 'The new screen starts empty: add the widgets you want with "Add widget".'}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          maxLength={MAX_NAME}
          data-autofocus
          onFocus={(e) => e.currentTarget.select()}
        />
        {error && (
          <Alert id="screen-name-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
            {error}
          </Alert>
        )}
        <Group id="screen-name-buttons" justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={name.trim().length === 0}>
            {screen ? 'Rename' : 'Create screen'}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

function DeleteScreenModal({ dialog, onClose }: { dialog: Dialog; onClose: () => void }) {
  const deleteScreen = useDashboardStore((s) => s.deleteScreen);
  const screenId = useDashboardStore((s) => s.screenId);
  const dashboard = useCurrentDashboard();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const screen = dialog?.kind === 'delete' ? dialog.screen : null;
  // The widgets are known only for the open screen, which is the one the menu deletes.
  const count = screen && screen.id === screenId ? dashboard.widgets.length : null;

  const close = () => {
    setError(null);
    setBusy(false);
    onClose();
  };

  const confirm = async () => {
    if (!screen) return;
    setBusy(true);
    try {
      await deleteScreen(screen.id);
      close();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      id="screen-delete-dialog"
      opened={screen != null}
      onClose={close}
      title="Delete screen"
      styles={{ title: { fontWeight: 700 } }}
    >
      <Stack id="screen-delete-body" gap="md">
        <Text size="sm">
          Delete <b>{screen?.name}</b>
          {count ? ` and its ${count === 1 ? 'widget' : `${count} widgets`}` : ''}? This cannot be undone. The
          widgets stay in the catalog, and your other screens are not changed.
        </Text>
        {error && (
          <Alert id="screen-delete-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
            {error}
          </Alert>
        )}
        <Group id="screen-delete-buttons" justify="flex-end" gap="sm">
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <Button color="red" loading={busy} onClick={() => void confirm()}>
            Delete screen
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
