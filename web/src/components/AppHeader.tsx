import { Avatar, Button, Group, Menu, Text, Title, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconCheck, IconPlus, IconRestore, IconChartPie2 } from '@tabler/icons-react';
import type { AppUser } from '../api/userApi';
import { useDashboardStore } from '../state/dashboardStore';
import { useUiStore } from '../state/uiStore';

export function AppHeader({ appName, users, user }: { appName: string; users: AppUser[]; user: AppUser }) {
  const setCurrentUser = useDashboardStore((s) => s.setCurrentUser);
  const resetDashboard = useDashboardStore((s) => s.resetDashboard);
  const setCatalogOpen = useUiStore((s) => s.setCatalogOpen);

  return (
    <Group id="app-header-bar" h="100%" px="lg" justify="space-between" wrap="nowrap">
      <Group id="app-header-brand" gap="xs" wrap="nowrap">
        <IconChartPie2 size={26} color="#a6d1ff" />
        <Title order={4} c="white">
          {appName}
        </Title>
      </Group>

      <Group id="app-header-actions" gap="sm" wrap="nowrap">
        <Button color="#40bfa3" c="#00005e" leftSection={<IconPlus size={16} />} onClick={() => setCatalogOpen(true)}>
          Add widget
        </Button>
        <Button
          variant="outline"
          color="white"
          leftSection={<IconRestore size={16} />}
          onClick={() => {
            if (window.confirm(`Reset ${user.name}'s dashboard to the ${user.role} default?`)) void resetDashboard();
          }}
        >
          Reset layout
        </Button>

        <Menu position="bottom-end" width={260} shadow="md">
          <Menu.Target>
            <UnstyledButton className="user-button">
              <Group gap="xs" wrap="nowrap">
                <Avatar variant="white" color="brand" radius="xl" size={32}>
                  {user.initials}
                </Avatar>
                <div id="app-header-user">
                  <Text size="sm" fw={700} lh={1.2} c="white">
                    {user.name}
                  </Text>
                  <Text size="xs" lh={1.2} c="brand.3">
                    {user.role}
                  </Text>
                </div>
                <IconChevronDown size={14} color="white" />
              </Group>
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Switch user (demo)</Menu.Label>
            {users.map((u) => (
              <Menu.Item
                key={u.id}
                onClick={() => setCurrentUser(u.id)}
                leftSection={
                  <Avatar color="brand" radius="xl" size={24}>
                    {u.initials}
                  </Avatar>
                }
                rightSection={u.id === user.id ? <IconCheck size={14} /> : null}
              >
                <Text size="sm">{u.name}</Text>
                <Text size="xs" c="dimmed">
                  {u.role}
                </Text>
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Group>
  );
}
