// iOS's notifications as `expo-notifications` gives them to the app: src/test/setup.ts puts this in
// its place. Tests read what iOS was asked, and act as the traveller.

import { act } from '@testing-library/react-native';
import { useSyncExternalStore } from 'react';

type Permission = 'undetermined' | 'granted' | 'denied';
type Request = {
  identifier: string;
  content: { title: string; body: string; data: Record<string, unknown> };
  /** When to show it; null for at once. */
  trigger: { type: string; date: number } | null;
};
type Response = { notification: { request: Request } };

type Phone = {
  permission: Permission;
  /** What the traveller will say when iOS asks. */
  answer: Permission;
  timesAsked: number;
  shown: Request[];
  scheduled: Request[];
  tapped: Response | null;
};

const atFirst: Phone = {
  permission: 'undetermined',
  answer: 'granted',
  timesAsked: 0,
  shown: [],
  scheduled: [],
  tapped: null,
};
let state: Phone = { ...atFirst };
let listeners: (() => void)[] = [];

export function resetNotifications() {
  state = { ...atFirst, shown: [], scheduled: [] };
  listeners = [];
}

function setTapped(tapped: Response | null) {
  state.tapped = tapped;
  for (const listener of listeners) listener();
}

const without = (requests: Request[], id: string) =>
  requests.filter(({ identifier }) => identifier !== id);

/** What the app imports as `expo-notifications`. */
export const expoNotifications = {
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: () => Promise.resolve({ status: state.permission }),
  requestPermissionsAsync: () => {
    if (state.permission === 'undetermined') {
      state.timesAsked += 1;
      state.permission = state.answer;
    }
    return Promise.resolve({ status: state.permission });
  },
  scheduleNotificationAsync: (request: Request) => {
    // iOS refuses those of an app that may not notify.
    if (state.permission !== 'granted') return Promise.reject(new Error('Not allowed'));
    const { identifier } = request;
    if (request.trigger) {
      state.scheduled = [...without(state.scheduled, identifier), request];
    } else {
      state.shown = [...without(state.shown, identifier), request];
    }
    return Promise.resolve(identifier);
  },
  cancelScheduledNotificationAsync: (identifier: string) => {
    state.scheduled = without(state.scheduled, identifier);
    return Promise.resolve();
  },
  cancelAllScheduledNotificationsAsync: () => {
    state.scheduled = [];
    return Promise.resolve();
  },
  useLastNotificationResponse: () =>
    useSyncExternalStore(
      (listener) => {
        listeners.push(listener);
        return () => {
          listeners = listeners.filter((each) => each !== listener);
        };
      },
      () => state.tapped,
    ),
  clearLastNotificationResponse: () => {
    setTapped(null);
  },
};

const textsOf = ({ content: { title, body } }: Request) => ({ title, body });

/** What iOS shows and will show, and the traveller who reads it. */
export const phone = {
  /** Sets what the traveller told iOS about this app's notifications. */
  setPermission(permission: Permission) {
    state.permission = permission;
  },
  /** Sets what they will say when iOS asks. */
  willAnswer(answer: 'granted' | 'denied') {
    state.answer = answer;
  },
  timesAsked: () => state.timesAsked,
  /** The notifications on the screen, oldest first. */
  shown: () => state.shown.map(textsOf),
  /** Those set for later. */
  scheduled: () =>
    state.scheduled.map((request) => ({ ...textsOf(request), at: request.trigger?.date })),
  /** Taps the newest notification; one set for later is shown first, as once its time has come. */
  async tap() {
    const request = [...state.scheduled, ...state.shown].at(-1);
    if (!request) throw new Error('No notification to tap');
    await act(() => {
      setTapped({ notification: { request } });
    });
  },
};
