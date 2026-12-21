import { Alert, Button, Card, Center, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconChartPie2, IconRefresh } from '@tabler/icons-react';

interface Props {
  appName: string;
  /** The server's reason when the sign-in token gives no access (403); absent when there is no valid token (401). */
  noAccess?: string;
}

/**
 * Where the login page would be when users sign in through the single sign-on (auth.mode token): there is nothing to
 * type here. Either the request came without a valid token (it expired, or the page was opened past the sign-on), or
 * the token does not give access to the application.
 */
export function SsoPage({ appName, noAccess }: Props) {
  return (
    <Center id="sso-page" mih="100vh" p="lg" className="login-page">
      <Card id="sso-card" withBorder radius="lg" padding="xl" w={440} maw="100%">
        <Stack id="sso-content" gap="md" align="center">
          <IconChartPie2 size={36} color="#0000a0" />
          <Title order={3}>{appName}</Title>
          {noAccess ? (
            <Alert
              id="sso-no-access"
              color="red"
              variant="light"
              w="100%"
              icon={<IconAlertTriangle size={16} />}
              title="No access"
            >
              <Text size="sm">{noAccess}</Text>
            </Alert>
          ) : (
            <Text id="sso-signed-out" size="sm" c="dimmed" ta="center">
              You are not signed in, or your sign-in has expired. Reload the page to sign in again through the single
              sign-on.
            </Text>
          )}
          <Button leftSection={<IconRefresh size={16} />} onClick={() => window.location.reload()}>
            Reload
          </Button>
        </Stack>
      </Card>
    </Center>
  );
}
