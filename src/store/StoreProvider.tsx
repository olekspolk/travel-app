import { useEffect, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';

import { api } from './api';
import { makeStore } from './store';

/** Gives the app its store. Each mount makes a new store, so every test starts from a clean one. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);
  // Clearing the cache on unmount ends the store's socket subscriptions and cache timers.
  useEffect(
    () => () => {
      store.dispatch(api.util.resetApiState());
    },
    [store],
  );
  return <Provider store={store}>{children}</Provider>;
}
