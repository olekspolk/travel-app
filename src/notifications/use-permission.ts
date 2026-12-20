import { getPermissionsAsync } from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

type Permission = Awaited<ReturnType<typeof getPermissionsAsync>>['status'];

/**
 * What iOS says about this app's notifications, undefined until it has. Read again when the app
 * comes to the front: after iOS's own question, and after a visit to iOS Settings.
 */
export function useNotificationPermission(): `${Permission}` | undefined {
  const [permission, setPermission] = useState<`${Permission}`>();
  useEffect(() => {
    const read = async () => {
      const { status } = await getPermissionsAsync();
      setPermission(status);
    };
    void read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read();
    });
    return () => {
      subscription.remove();
    };
  }, []);
  return permission;
}
