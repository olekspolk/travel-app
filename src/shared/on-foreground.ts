import { AppState } from 'react-native';

/** Calls `listener` each time the app comes back to the foreground. Returns what stops it. */
export function onForeground(listener: () => void): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') listener();
  });
  return () => {
    subscription.remove();
  };
}
