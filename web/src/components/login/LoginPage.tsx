import { Alert, Button, Card, Center, Stack, Text, TextInput, Title } from '@mantine/core';
import { IconAlertTriangle, IconChartPie2, IconLogin2 } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { SESSION_KEY, signIn } from '../../api/sessionApi';

/** Signing in with a user id alone, until single sign-on (SSO) takes its place. */
export function LoginPage({ appName }: { appName: string }) {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState('');
  const login = useMutation({
    mutationFn: () => signIn(userId.trim()),
    onSuccess: (user) => queryClient.setQueryData(SESSION_KEY, user),
  });

  return (
    <Center id="login-page" mih="100vh" p="lg" className="login-page">
      <Card id="login-card" withBorder radius="lg" padding="xl" w={400} maw="100%">
        <form
          id="login-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (userId.trim()) login.mutate();
          }}
        >
          <Stack id="login-fields" gap="md">
            <Stack id="login-heading" gap={4} align="center">
              <IconChartPie2 size={36} color="#0000a0" />
              <Title order={3}>{appName}</Title>
              <Text size="sm" c="dimmed">
                Sign in to see your dashboard
              </Text>
            </Stack>
            <TextInput
              id="login-user-id"
              attributes={{ root: { id: 'login-user-id-field' } }}
              label="User ID"
              placeholder="e.g. u-alex"
              autoComplete="username"
              autoFocus
              maxLength={40}
              value={userId}
              onChange={(e) => {
                setUserId(e.currentTarget.value);
                login.reset();
              }}
            />
            {login.error && (
              <Alert id="login-error" color="red" variant="light" p="xs" icon={<IconAlertTriangle size={16} />}>
                <Text size="sm">{login.error.message}</Text>
              </Alert>
            )}
            <Button
              type="submit"
              fullWidth
              leftSection={<IconLogin2 size={16} />}
              disabled={!userId.trim()}
              loading={login.isPending}
            >
              Sign in
            </Button>
            <Text size="xs" c="dimmed" ta="center">
              Single sign-on (SSO) will replace this page.
            </Text>
          </Stack>
        </form>
      </Card>
    </Center>
  );
}
