import { combineSlices, configureStore } from '@reduxjs/toolkit';

import { config } from '@/config';
import { Socket } from '@/realtime';

import { api } from './api';
import { connectionSlice, followConnection } from './connection';
import { preferencesSlice } from './preferences';

// Add a feature's slice here, imported from the feature's index.ts.
const rootReducer = combineSlices(api, connectionSlice, preferencesSlice);

export type RootState = ReturnType<typeof rootReducer>;

/** What thunks and RTK Query lifecycle callbacks receive as `extra`. */
type StoreExtra = { socket: Socket };

export function makeStore() {
  const extra: StoreExtra = { socket: new Socket(config.socketUrl) };
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: extra } }).concat(api.middleware),
  });
  followConnection(extra.socket, store.dispatch);
  return store;
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
