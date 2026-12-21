import { QueryStatus } from '@reduxjs/toolkit/query';
import { waitFor } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import type { SocketStatus } from '@/realtime';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { server } from '@/test/server';
import { createTestStore } from '@/test/store';

import { api } from './api';
import { selectConnectionStatus } from './connection';
import type { AppStore } from './store';
import { streamUpdates } from './stream-updates';

type Gate = { gate: string };

// A query that stays live and asks to load again after the socket reconnects.
const gateApi = api.injectEndpoints({
  endpoints: (build) => ({
    getGate: build.query<Gate, string>({
      query: (flight) => `gates/${flight}`,
      onCacheEntryAdded: (flight, lifecycle) =>
        streamUpdates(lifecycle, { channel: `gate:${flight}`, apply: () => undefined }),
    }),
  }),
});

/** Answers with gate B1, then B2, and so on. */
function serveGates() {
  let count = 0;
  server.use(
    http.get(`${config.apiUrl}/gates/:flight`, () => {
      count += 1;
      return HttpResponse.json({ gate: `B${count}` });
    }),
  );
}

/** Lets the fake network answer until `happened`. How long that takes depends on the machine. */
async function until(happened: () => boolean) {
  while (!happened()) await jest.advanceTimersByTimeAsync(0);
}

const statusIs = (store: AppStore, status: SocketStatus) => () =>
  selectConnectionStatus(store.getState()) === status;

/** Drops the connection once the query is live, then lets the socket reconnect. */
async function dropAndRestore(store: AppStore, socketServer: ReturnType<typeof fakeSocketServer>) {
  await until(statusIs(store, 'open'));
  socketServer.goDown();
  await until(statusIs(store, 'reconnecting'));
  socketServer.restart();
  await jest.advanceTimersByTimeAsync(1_000);
  await until(statusIs(store, 'open'));
}

const gateQuery = (store: AppStore) => gateApi.endpoints.getGate.select('BA117')(store.getState());

test('tells whether the live connection is open or reconnecting', async () => {
  serveGates();
  const socketServer = fakeSocketServer();
  const store = createTestStore();

  void store.dispatch(gateApi.endpoints.getGate.initiate('BA117'));
  await waitFor(() => expect(selectConnectionStatus(store.getState())).toBe('open'));
  socketServer.goDown();

  await waitFor(() => expect(selectConnectionStatus(store.getState())).toBe('reconnecting'));
});

test('loads a query that asks for it again after the connection comes back', async () => {
  jest.useFakeTimers();
  serveGates();
  const socketServer = fakeSocketServer();
  const store = createTestStore();

  void store.dispatch(
    gateApi.endpoints.getGate.initiate('BA117', {
      subscriptionOptions: { refetchOnReconnect: true },
    }),
  );
  await dropAndRestore(store, socketServer);
  await until(() => gateQuery(store).status === QueryStatus.fulfilled);

  expect(gateQuery(store).data).toEqual({ gate: 'B2' });
});

test('leaves a query that does not ask for it alone after the connection comes back', async () => {
  jest.useFakeTimers();
  serveGates();
  const socketServer = fakeSocketServer();
  const store = createTestStore();

  void store.dispatch(gateApi.endpoints.getGate.initiate('BA117'));
  await dropAndRestore(store, socketServer);

  // A query loading again would be pending by now, or have the second answer.
  expect(gateQuery(store).status).toBe(QueryStatus.fulfilled);
  expect(gateQuery(store).data).toEqual({ gate: 'B1' });
});
