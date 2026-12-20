import {
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
  setNotificationHandler,
} from 'expo-notifications';
import type { Href } from 'expo-router';

/** A path within the app, such as "/search/holds/h1". */
export type AppLink = Extract<Href, `/${string}`>;

type Notice = {
  /** A notice takes the place of an earlier one with its id. */
  id: string;
  title: string;
  body: string;
  /** What a tap opens. */
  link: AppLink;
  /** When to show it, in milliseconds since the epoch; at once without it. */
  at?: number;
};

// Without this, iOS keeps to itself whatever comes while the app is open.
setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
});

/** Has iOS ask the traveller whether the app may notify them. It asks only once. */
export async function askToNotify() {
  await requestPermissionsAsync();
}

/** Has iOS show a notice, also when the app is closed by then; none if the traveller refused them. */
export async function notify({ id, title, body, link, at }: Notice) {
  const { status } = await getPermissionsAsync();
  if (status !== 'granted') return;
  await scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data: { link } },
    trigger: at === undefined ? null : { type: SchedulableTriggerInputTypes.DATE, date: at },
  });
}

/** Takes back a notice set for later. */
export const takeBack = (id: string) => cancelScheduledNotificationAsync(id);

/** Takes back every notice set for later. */
export const takeBackAllSet = () => cancelAllScheduledNotificationsAsync();
