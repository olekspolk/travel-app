import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import type { AppLink } from './notify';

const isAppLink = (link: unknown): link is AppLink =>
  typeof link === 'string' && link.startsWith('/');

/** Opens what a tapped notice is about, also when the tap started the app. */
export function useNotificationTaps() {
  // The hook's router, unlike `router`, works while the app is only starting.
  const router = useRouter();
  const tapped = useLastNotificationResponse();
  const link = tapped?.notification.request.content.data?.link;
  useEffect(() => {
    if (!isAppLink(link)) return;
    // The tab's first screen is under it, as under a screen opened from a link.
    // It opens no second copy of a screen already shown.
    router.navigate(link, { withAnchor: true });
    clearLastNotificationResponse();
  }, [link, router]);
}
