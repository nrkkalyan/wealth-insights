import { Avatar, Button, Group, Menu, Text, Title, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconCheck, IconPlus, IconRestore, IconChartPie2 } from '@tabler/icons-react';
import { useDashboardStore } from '../state/dashboardStore';
import { useUiStore } from '../state/uiStore';
import { USERS, getUser } from '../state/users';

export function AppHeader() {
  const currentUserId = useDashboardStore((s) => s.currentUserId);
  const setCurrentUser = useDashboardStore((s) => s.setCurrentUser);
  const resetDashboard = useDashboardStore((s) => s.resetDashboard);
  const setCatalogOpen = useUiStore((s) => s.setCatalogOpen);
  const user = getUser(currentUserId);

  return (
    <Group h="100%" px="lg" justify="space-between" wrap="nowrap">
      <Group gap="xs" wrap="nowrap">
        <IconChartPie2 size={24} color="#257de0" />
        <Title order={4}>Omega Insights</Title>
      </Group>

      <Group gap="sm" wrap="nowrap">
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCatalogOpen(true)}>
          Add widget
        </Button>
        <Button
          variant="default"
          leftSection={<IconRestore size={16} />}
          onClick={() => {
            if (window.confirm(`Reset ${user.name}'s dashboard to the ${user.role} default?`)) resetDashboard();
          }}
        >
          Reset layout
        </Button>

        <Menu position="bottom-end" width={260} shadow="md">
          <Menu.Target>
            <UnstyledButton className="user-button">
              <Group gap="xs" wrap="nowrap">
                <Avatar color="blue" radius="xl" size={32}>
                  {user.initials}
                </Avatar>
                <div>
                  <Text size="sm" fw={600} lh={1.2}>
                    {user.name}
                  </Text>
                  <Text size="xs" c="dimmed" lh={1.2}>
                    {user.role}
                  </Text>
                </div>
                <IconChevronDown size={14} />
              </Group>
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Switch user (demo)</Menu.Label>
            {USERS.map((u) => (
              <Menu.Item
                key={u.id}
                onClick={() => setCurrentUser(u.id)}
                leftSection={
                  <Avatar color="blue" radius="xl" size={24}>
                    {u.initials}
                  </Avatar>
                }
                rightSection={u.id === currentUserId ? <IconCheck size={14} /> : null}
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
