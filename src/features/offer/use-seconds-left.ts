import { useSyncExternalStore } from 'react';

import type { TimedHold } from './hold-api';

const SECOND = 1_000;

const secondsUntil = (endsAt: number) => Math.max(0, Math.ceil((endsAt - Date.now()) / SECOND));

/** Calls `onSecond` as each whole second before `endsAt` begins. Returns a function that stops it. */
function eachSecondUntil(endsAt: number, onSecond: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    const left = endsAt - Date.now();
    if (left <= 0) return;
    const wholeSecondsAfter = Math.ceil(left / SECOND) - 1;
    timer = setTimeout(
      () => {
        onSecond();
        wait();
      },
      left - wholeSecondsAfter * SECOND,
    );
  };
  wait();
  return () => {
    clearTimeout(timer);
  };
}

/** When a hold ends, on this device's clock; one that ended already, or no hold, is long past. */
const endOf = (hold: TimedHold | undefined) => (hold?.status === 'active' ? hold.endsAt : 0);

/**
 * The whole seconds a hold has left: 0 once it ended, whether or not the API has said so yet.
 * Read from the clock, so it is right after the app was in the background.
 */
export function useSecondsLeft(hold: TimedHold): number {
  const endsAt = endOf(hold);
  return useSyncExternalStore(
    (onSecond) => eachSecondUntil(endsAt, onSecond),
    () => secondsUntil(endsAt),
  );
}

/** Whether a hold still has time left. Renders again only when it ends, not every second. */
export function useIsRunning(hold: TimedHold | undefined): boolean {
  const endsAt = endOf(hold);
  return useSyncExternalStore(
    (onSecond) => eachSecondUntil(endsAt, onSecond),
    () => secondsUntil(endsAt) > 0,
  );
}
