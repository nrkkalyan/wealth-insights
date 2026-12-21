import { Alert, AppShell, Button, Center, Group, Loader, Text, Title } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { ApiError, setOnUnauthorized } from './api/client';
import { SESSION_KEY, useSession } from './api/sessionApi';
import { isTokenSignIn, useSettings, type AppSettings } from './api/settingsApi';
import type { AppUser } from './api/userApi';
import { useWidgetCatalog, useWidgetEntities } from './api/widgetApi';
import { AppHeader } from './components/AppHeader';
import { DashboardGrid } from './components/DashboardGrid';
import { DetailsPanel } from './components/DetailsPanel';
import { MaximizedWidget } from './components/MaximizedWidget';
import { RecordPanel } from './components/RecordPanel';
import { ScreenTabs } from './components/ScreenTabs';
import { WidgetBuilderPage } from './components/builder/WidgetBuilderPage';
import { ChatPanel } from './components/chat/ChatPanel';
import { ChatResultCard } from './components/chat/ChatResultCard';
import { WidgetCatalog } from './components/WidgetCatalog';
import { WidgetEditorPage } from './components/editor/WidgetEditorPage';
import { LoginPage } from './components/login/LoginPage';
import { SsoPage } from './components/login/SsoPage';
import { useChatStore } from './state/chatStore';
import { useDashboardStore } from './state/dashboardStore';
import { useUiStore } from './state/uiStore';
import { useWidgetAdmin } from './state/useWidgetAdmin';

/**
 * The login page until someone is signed in, then their dashboard. With the single sign-on (auth.mode token) there
 * is no login page: the token says who is signed in, and SsoPage explains when it is missing or gives no access.
 */
export default function App() {
  const queryClient = useQueryClient();
  const settings = useSettings();
  const session = useSession();

  // A 401 from any request means the session ended: back to the login page.
  useEffect(() => {
    setOnUnauthorized(() => queryClient.setQueryData(SESSION_KEY, null));
    return () => setOnUnauthorized(null);
  }, [queryClient]);

  // Once nobody is signed in (signed out, or the session ended), forget what the last user loaded. This runs after
  // the dashboard has unmounted: removed while its queries were still shown, they would be asked for again, and
  // answered 401.
  const signedOut = session.data === null;
  useEffect(() => {
    if (signedOut) forgetSignedInData(queryClient);
  }, [signedOut, queryClient]);

  // 403 from /api/session: the single sign-on's token gives no access to the application.
  const noAccess = session.error instanceof ApiError && session.error.status === 403 ? session.error.message : null;
  const startupError = settings.error ?? (noAccess ? null : session.error);
  if (startupError) return <StartupError message={startupError.message} />;
  if (!settings.data || session.isPending) return <StartupLoading />;
  if (noAccess || (!session.data && isTokenSignIn(settings.data))) {
    return <SsoPage appName={settings.data['app.name']} noAccess={noAccess ?? undefined} />;
  }
  if (!session.data) return <LoginPage appName={settings.data['app.name']} />;
  return <SignedInApp user={session.data} settings={settings.data} />;
}

function SignedInApp({ user, settings }: { user: AppUser; settings: AppSettings }) {
  const catalog = useWidgetCatalog();
  const entities = useWidgetEntities();
  const currentUserId = useDashboardStore((s) => s.currentUserId);
  const setCurrentUser = useDashboardStore((s) => s.setCurrentUser);
  const load = useDashboardStore((s) => s.load);
  const loadedFor = useDashboardStore((s) => s.loadedFor);
  const screenId = useDashboardStore((s) => s.screenId);
  const loadedScreen = useDashboardStore((s) => s.loadedScreen);
  const loadError = useDashboardStore((s) => s.loadError);
  const saveError = useDashboardStore((s) => s.saveError);
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  const admin = useWidgetAdmin();
  const chatOpen = useChatStore((s) => s.open);
  const resetChat = useChatStore((s) => s.reset);

  useEffect(() => {
    setCurrentUser(user.id);
    // Another user's questions and answers are not theirs to see.
    resetChat();
  }, [user.id, setCurrentUser, resetChat]);

  // The builder and editor are for admins.
  useEffect(() => {
    if (!admin && page !== 'dashboard') setPage('dashboard');
  }, [admin, page, setPage]);

  useEffect(() => {
    if (currentUserId === user.id) void load(user.id);
  }, [currentUserId, user.id, load]);

  const startupError = catalog.error ?? entities.error;
  if (startupError) return <StartupError message={startupError.message} />;
  if (currentUserId !== user.id || !catalog.data || !entities.data) return <StartupLoading />;

  // The assistant sits on the left of the dashboard (not of the builder or editor pages).
  const chatShown = chatOpen && page === 'dashboard';

  return (
    <AppShell
      id="app-shell"
      header={{ height: 64 }}
      navbar={{
        width: 360,
        breakpoint: 'sm',
        collapsed: { desktop: !chatShown, mobile: !chatShown },
      }}
      padding="lg"
    >
      <AppShell.Header id="app-header">
        <AppHeader
          appName={settings['app.name']}
          user={user}
          admin={admin}
          signOutTo={isTokenSignIn(settings) ? (settings['auth.logout-url'] ?? null) : undefined}
        />
      </AppShell.Header>
      <AppShell.Navbar id="app-chat-navbar">{chatShown && <ChatPanel />}</AppShell.Navbar>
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
                {settings['app.data-note']} · amounts in {settings['display.currency']}
              </Text>
            </Group>
            {saveError && (
              <Alert id="app-save-error" color="red" variant="light" mb="md" icon={<IconAlertTriangle size={16} />}>
                Your last change was not saved: {saveError}
              </Alert>
            )}
            <ChatResultCard />
            {loadedFor === user.id && <ScreenTabs />}
            {loadError ? (
              <Alert id="app-load-error" color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
                Could not load {user.name}'s dashboard: {loadError}
              </Alert>
            ) : loadedFor === user.id && screenId != null && loadedScreen === screenId ? (
              // key: remount the grid per user and screen so each saved layout is applied cleanly
              <DashboardGrid key={`${user.id}:${screenId}`} />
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

/** Drops every cached answer except the settings and who is signed in, which do not depend on the user. */
function forgetSignedInData(queryClient: QueryClient) {
  queryClient.removeQueries({
    predicate: (q) => !['settings', 'session'].includes(String(q.queryKey[0])),
  });
}

function StartupError({ message }: { message: string }): ReactNode {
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
          {message}. Start the Spring Boot API (port 8080) and try again.
        </Text>
        <Button size="xs" variant="light" color="red" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </Alert>
    </Center>
  );
}

function StartupLoading() {
  return (
    <Center id="app-startup-loading" h="100vh">
      <Loader type="dots" />
    </Center>
  );
}
