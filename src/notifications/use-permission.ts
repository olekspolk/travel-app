import { getPermissionsAsync, type PermissionStatus } from 'expo-notifications';
import { useEffect, useState } from 'react';

import { onForeground } from '@/shared';

/**
 * What iOS says about this app's notifications, undefined until it has. Read again when the app
 * comes to the front: after iOS's own question, and after a visit to iOS Settings.
 */
export function useNotificationPermission(): PermissionStatus | undefined {
  const [permission, setPermission] = useState<PermissionStatus>();
  useEffect(() => {
    const read = async () => {
      const { status } = await getPermissionsAsync();
      setPermission(status);
    };
    void read();
    return onForeground(() => {
      void read();
    });
  }, []);
  return permission;
}
