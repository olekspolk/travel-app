import { useSyncExternalStore } from 'react';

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
 * The whole seconds until `endsAt` (as `Date.now()` tells time), 0 once it passed or without one.
 * It is read from the clock, so it is right after the app was in the background.
 */
export function useSecondsLeft(endsAt = 0): number {
  return useSyncExternalStore(
    (onSecond) => eachSecondUntil(endsAt, onSecond),
    () => secondsUntil(endsAt),
  );
}
