import { isWidgetAdminEnabled, useSettings } from '../api/settingsApi';
import { useSession } from '../api/sessionApi';

/**
 * Whether the signed-in user may manage widgets here: switch them on and off, build them and edit them. Only admins
 * may, and only where the environment allows it. The server checks the same on every such request.
 */
export function useWidgetAdmin(): boolean {
  const { data: settings } = useSettings();
  const { data: user } = useSession();
  return isWidgetAdminEnabled(settings) && !!user?.canManageWidgets;
}
