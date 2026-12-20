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

/**
 * The whole seconds a hold has left: 0 once it ended, whether or not the API has said so yet, and
 * without a hold. Read from the clock, so it is right after the app was in the background.
 */
export function useSecondsLeft(hold: TimedHold | undefined): number {
  const endsAt = hold?.status === 'active' ? hold.endsAt : 0;
  return useSyncExternalStore(
    (onSecond) => eachSecondUntil(endsAt, onSecond),
    () => secondsUntil(endsAt),
  );
}
