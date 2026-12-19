import { api, makeStore, type AppStore } from '@/store';

// Removing the cache entries ends their socket subscriptions, so nothing outlives the test.
const stores: AppStore[] = [];
afterEach(() => {
  for (const store of stores.splice(0)) store.dispatch(api.util.resetApiState());
});

/** A store, as the app makes it, that is torn down after the test. */
export function createTestStore(): AppStore {
  const store = makeStore();
  stores.push(store);
  return store;
}
