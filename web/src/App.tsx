import { AppShell, Group, Text, Title } from '@mantine/core';
import { AppHeader } from './components/AppHeader';
import { DashboardGrid } from './components/DashboardGrid';
import { DetailsPanel } from './components/DetailsPanel';
import { MaximizedWidget } from './components/MaximizedWidget';
import { WidgetCatalog } from './components/WidgetCatalog';
import { useDashboardStore } from './state/dashboardStore';
import { getUser } from './state/users';

export default function App() {
  const currentUserId = useDashboardStore((s) => s.currentUserId);
  const user = getUser(currentUserId);

  return (
    <AppShell header={{ height: 64 }} padding="lg">
      <AppShell.Header>
        <AppHeader />
      </AppShell.Header>
      <AppShell.Main className="main">
        <Group justify="space-between" align="flex-end" mb="md">
          <div>
            <Title order={2}>{user.name.split(' ')[0]}'s dashboard</Title>
            <Text size="sm" c="dimmed">
              Drag a widget by its title to move it, and pull its bottom-right corner to resize. Click a bar or slice
              to see the records behind it.
            </Text>
          </div>
          <Text size="xs" c="dimmed">
            Sample data · amounts in USD
          </Text>
        </Group>
        {/* key: remount the grid per user so each user's saved layout is applied cleanly */}
        <DashboardGrid key={currentUserId} />
      </AppShell.Main>
      <WidgetCatalog />
      <DetailsPanel />
      <MaximizedWidget />
    </AppShell>
  );
}
