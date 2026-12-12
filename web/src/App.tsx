import { Alert, AppShell, Button, Center, Group, Loader, Text, Title } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useEffect } from 'react';
import { isWidgetAdmin, useSettings } from './api/settingsApi';
import { useUsers } from './api/userApi';
import { useWidgetCatalog, useWidgetEntities } from './api/widgetApi';
import { AppHeader } from './components/AppHeader';
import { DashboardGrid } from './components/DashboardGrid';
import { DetailsPanel } from './components/DetailsPanel';
import { MaximizedWidget } from './components/MaximizedWidget';
import { RecordPanel } from './components/RecordPanel';
import { WidgetBuilderPage } from './components/builder/WidgetBuilderPage';
import { WidgetCatalog } from './components/WidgetCatalog';
import { WidgetEditorPage } from './components/editor/WidgetEditorPage';
import { useDashboardStore } from './state/dashboardStore';
import { useUiStore } from './state/uiStore';

export default function App() {
  const settings = useSettings();
  const users = useUsers();
  const catalog = useWidgetCatalog();
  const entities = useWidgetEntities();
  const currentUserId = useDashboardStore((s) => s.currentUserId);
  const setCurrentUser = useDashboardStore((s) => s.setCurrentUser);
  const load = useDashboardStore((s) => s.load);
  const loadedFor = useDashboardStore((s) => s.loadedFor);
  const loadError = useDashboardStore((s) => s.loadError);
  const saveError = useDashboardStore((s) => s.saveError);
  const page = useUiStore((s) => s.page);

  // Fall back to the first user when none is saved, or the saved one no longer exists.
  useEffect(() => {
    if (users.data?.length && !users.data.some((u) => u.id === currentUserId)) setCurrentUser(users.data[0].id);
  }, [users.data, currentUserId, setCurrentUser]);

  const user = users.data?.find((u) => u.id === currentUserId);

  useEffect(() => {
    if (user) void load(user.id);
  }, [user, load]);

  const startupError = settings.error ?? users.error ?? catalog.error ?? entities.error;
  if (startupError) {
    return (
      <Center id="app-startup-error" h="100vh" p="lg">
        <Alert
          id="app-startup-error-message"
          color="red"
          title="Cannot reach the API"
          icon={<IconAlertTriangle />}
          maw={520}
        >
          <Text size="sm" mb="sm">
            {startupError.message}. Start the Spring Boot API (port 8080) and try again.
          </Text>
          <Button size="xs" variant="light" color="red" onClick={() => window.location.reload()}>
            Retry
          </Button>
        </Alert>
      </Center>
    );
  }

  if (!user || !catalog.data || !entities.data || !settings.data) {
    return (
      <Center id="app-startup-loading" h="100vh">
        <Loader type="dots" />
      </Center>
    );
  }

  const admin = isWidgetAdmin(settings.data);

  return (
    <AppShell id="app-shell" header={{ height: 64 }} padding="lg">
      <AppShell.Header id="app-header">
        <AppHeader appName={settings.data['app.name']} users={users.data ?? []} user={user} admin={admin} />
      </AppShell.Header>
      <AppShell.Main id="app-main" className="main">
        {admin && page === 'builder' ? (
          <WidgetBuilderPage />
        ) : admin && page === 'editor' ? (
          <WidgetEditorPage />
        ) : (
          <>
            <Group id="app-title-bar" justify="space-between" align="flex-end" mb="md">
              <div id="app-title">
                <Title order={2}>{user.name.split(' ')[0]}'s dashboard</Title>
                <Text size="sm" c="dimmed">
                  Drag a widget by its title to move it, and pull its bottom-right corner to resize. Click a bar or
                  slice to see the records behind it.
                </Text>
              </div>
              <Text size="xs" c="dimmed">
                {settings.data['app.data-note']} · amounts in {settings.data['display.currency']}
              </Text>
            </Group>
            {saveError && (
              <Alert id="app-save-error" color="red" variant="light" mb="md" icon={<IconAlertTriangle size={16} />}>
                Your last change was not saved: {saveError}
              </Alert>
            )}
            {loadError ? (
              <Alert id="app-load-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
                Could not load {user.name}'s dashboard: {loadError}
              </Alert>
            ) : loadedFor === user.id ? (
              // key: remount the grid per user so each user's saved layout is applied cleanly
              <DashboardGrid key={user.id} />
            ) : (
              <Center id="app-dashboard-loading" mih="40vh">
                <Loader type="dots" />
              </Center>
            )}
          </>
        )}
      </AppShell.Main>
      <WidgetCatalog />
      <DetailsPanel />
      <MaximizedWidget />
      <RecordPanel />
    </AppShell>
  );
}
