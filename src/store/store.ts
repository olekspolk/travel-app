import { combineSlices, configureStore } from '@reduxjs/toolkit';

import { config } from '@/config';
import { Socket } from '@/realtime';

import { api } from './api';

// Add a feature's slice here, imported from the feature's index.ts.
const rootReducer = combineSlices(api);

export type RootState = ReturnType<typeof rootReducer>;

/** What thunks and RTK Query lifecycle callbacks receive as `extra`. */
type StoreExtra = { socket: Socket };

export function makeStore() {
  const extra: StoreExtra = { socket: new Socket(config.socketUrl) };
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: extra } }).concat(api.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
