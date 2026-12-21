import { Avatar, Button, Group, Menu, Text, Title, UnstyledButton } from '@mantine/core';
import {
  IconArrowLeft,
  IconChartPie2,
  IconChevronDown,
  IconLogout2,
  IconMessageChatbot,
  IconPlus,
  IconRestore,
  IconWand,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { SESSION_KEY, signOut } from '../api/sessionApi';
import type { AppUser } from '../api/userApi';
import { useChatStore } from '../state/chatStore';
import { useCurrentScreen, useDashboardStore } from '../state/dashboardStore';
import { useUiStore } from '../state/uiStore';

interface Props {
  appName: string;
  user: AppUser;
  /** The user is an admin and widget admin is on here: the widget builder is offered. */
  admin: boolean;
  /**
   * With the single sign-on: where Sign out sends the browser (its logout page), or null for no Sign out, as the
   * application cannot end a sign-on session itself. Undefined with the login page: Sign out ends the server session.
   */
  signOutTo?: string | null;
}

export function AppHeader({ appName, user, admin, signOutTo }: Props) {
  const queryClient = useQueryClient();
  const saveNow = useDashboardStore((s) => s.saveNow);
  const clearDashboard = useDashboardStore((s) => s.clear);
  const resetDashboard = useDashboardStore((s) => s.resetDashboard);
  const screen = useCurrentScreen();
  const setCatalogOpen = useUiStore((s) => s.setCatalogOpen);
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  const chatOpen = useChatStore((s) => s.open);
  const setChatOpen = useChatStore((s) => s.setOpen);

  return (
    <Group id="app-header-bar" h="100%" px="lg" justify="space-between" wrap="nowrap">
      <Group id="app-header-brand" gap="xs" wrap="nowrap">
        <IconChartPie2 size={26} color="#a6d1ff" />
        <Title order={4} c="white">
          {appName}
        </Title>
      </Group>

      <Group id="app-header-actions" gap="sm" wrap="nowrap">
        {page !== 'dashboard' ? (
          <Button
            variant="outline"
            color="white"
            leftSection={<IconArrowLeft size={16} />}
            onClick={() => setPage('dashboard')}
          >
            Back to dashboard
          </Button>
        ) : (
          <>
            {!chatOpen && (
              <Button
                variant="subtle"
                color="white"
                leftSection={<IconMessageChatbot size={16} />}
                onClick={() => setChatOpen(true)}
              >
                Assistant
              </Button>
            )}
            {admin && (
              <Button
                variant="subtle"
                color="white"
                leftSection={<IconWand size={16} />}
                onClick={() => setPage('builder')}
              >
                Widget builder
              </Button>
            )}
            <Button
              color="#40bfa3"
              c="#00005e"
              leftSection={<IconPlus size={16} />}
              onClick={() => setCatalogOpen(true)}
            >
              Add widget
            </Button>
            <Button
              variant="outline"
              color="white"
              leftSection={<IconRestore size={16} />}
              onClick={() => {
                if (window.confirm(`Reset "${screen?.name ?? 'this screen'}" to the ${user.role} default widgets?`))
                  void resetDashboard();
              }}
            >
              Reset layout
            </Button>
          </>
        )}

        <Menu position="bottom-end" width={260} shadow="md">
          <Menu.Target>
            <UnstyledButton className="user-button">
              <Group id="app-header-user-button" gap="xs" wrap="nowrap">
                <Avatar id="app-header-avatar" variant="white" color="brand" radius="xl" size={32}>
                  {user.initials}
                </Avatar>
                <div id="app-header-user">
                  <Text size="sm" fw={700} lh={1.2} c="white">
                    {user.name}
                  </Text>
                  <Text size="xs" lh={1.2} c="brand.3">
                    {user.role}
                    {user.accessRole === 'admin' && ` · ${user.accessRoleLabel}`}
                  </Text>
                </div>
                <IconChevronDown size={14} color="white" />
              </Group>
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown id="app-header-user-menu">
            <Menu.Label id="app-header-user-menu-label">
              Signed in as {user.id} · {user.accessRoleLabel}
            </Menu.Label>
            {signOutTo !== null && (
              <Menu.Item
                leftSection={<IconLogout2 size={14} />}
                onClick={async () => {
                  // Save what is pending while still signed in; then sign out and forget what this user loaded.
                  await saveNow();
                  if (signOutTo) {
                    window.location.assign(signOutTo);
                    return;
                  }
                  await signOut().catch(() => undefined);
                  // What this user loaded is forgotten by App once the login page shows (see forgetSignedInData).
                  queryClient.setQueryData(SESSION_KEY, null);
                  clearDashboard();
                  setPage('dashboard');
                }}
              >
                Sign out
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Group>
  );
}
