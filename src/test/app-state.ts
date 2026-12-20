import { act } from '@testing-library/react-native';
import { AppState } from 'react-native';

// React Native's Jest setup mocks AppState with jest.fn, so tests send its events themselves.

/** Tells every AppState listener the app came back to the foreground, as iOS does. */
export async function bringAppToForeground() {
  const listeners = jest
    .mocked(AppState.addEventListener)
    .mock.calls.filter(([type]) => type === 'change')
    .map(([, listener]) => listener);
  await act(() => {
    for (const listener of listeners) listener('active');
  });
}
