import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { server } from '@/test/server';
import { createTestStore } from '@/test/store';

import { api } from './api';
import { selectConnectionStatus } from './connection';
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

function countGateRequests() {
  const requests = { count: 0 };
  server.use(
    http.get(`${config.apiUrl}/gates/:flight`, () => {
      requests.count += 1;
      return HttpResponse.json({ gate: `B${requests.count}` });
    }),
  );
  return requests;
}

/** Drops the connection once the query is live, then lets the socket reconnect. */
async function dropAndRestore(socketServer: ReturnType<typeof fakeSocketServer>) {
  await jest.advanceTimersByTimeAsync(0);
  socketServer.goDown();
  await jest.advanceTimersByTimeAsync(0);
  socketServer.restart();
  await jest.advanceTimersByTimeAsync(1_000);
}

test('tells whether the live connection is open or reconnecting', async () => {
  jest.useFakeTimers();
  countGateRequests();
  const socketServer = fakeSocketServer();
  const store = createTestStore();

  void store.dispatch(gateApi.endpoints.getGate.initiate('BA117'));
  await jest.advanceTimersByTimeAsync(0);
  expect(selectConnectionStatus(store.getState())).toBe('open');

  socketServer.goDown();
  await jest.advanceTimersByTimeAsync(0);
  expect(selectConnectionStatus(store.getState())).toBe('reconnecting');
});

test('loads a query that asks for it again after the connection comes back', async () => {
  jest.useFakeTimers();
  const requests = countGateRequests();
  const socketServer = fakeSocketServer();
  const store = createTestStore();

  void store.dispatch(
    gateApi.endpoints.getGate.initiate('BA117', {
      subscriptionOptions: { refetchOnReconnect: true },
    }),
  );
  await dropAndRestore(socketServer);

  expect(requests.count).toBe(2);
  expect(gateApi.endpoints.getGate.select('BA117')(store.getState()).data).toEqual({ gate: 'B2' });
});

test('leaves a query that does not ask for it alone after the connection comes back', async () => {
  jest.useFakeTimers();
  const requests = countGateRequests();
  const socketServer = fakeSocketServer();
  const store = createTestStore();

  void store.dispatch(gateApi.endpoints.getGate.initiate('BA117'));
  await dropAndRestore(socketServer);

  expect(requests.count).toBe(1);
});
