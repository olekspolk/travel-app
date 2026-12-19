import { waitFor } from '@testing-library/react-native';
import { delay, http, HttpResponse } from 'msw';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { server } from '@/test/server';

import { api } from './api';
import { makeStore, type AppStore } from './store';
import { streamUpdates } from './stream-updates';

type Flight = { number: string; gate: string };

function isFlight(data: unknown): data is Flight {
  return isGateChange(data) && 'number' in data && typeof data.number === 'string';
}

function isGateChange(data: unknown): data is { gate: string } {
  return (
    typeof data === 'object' && data !== null && 'gate' in data && typeof data.gate === 'string'
  );
}

// How a feature uses streamUpdates: a query whose cached data the socket keeps live.
const flightApi = api.injectEndpoints({
  endpoints: (build) => ({
    getFlight: build.query<Flight, string>({
      query: (number) => `flights/${number}`,
      transformResponse: (response: unknown) => {
        if (!isFlight(response)) throw new Error('The server sent an invalid flight.');
        return response;
      },
      onCacheEntryAdded: (number, lifecycle) =>
        streamUpdates(lifecycle, {
          channel: () => `flight:${number}`,
          apply: (flight, data) => {
            if (isGateChange(data)) flight.gate = data.gate;
          },
        }),
    }),
  }),
});

// Removing the cache entries ends their socket subscriptions, so nothing outlives the test.
const stores: AppStore[] = [];
function createStore() {
  const store = makeStore();
  stores.push(store);
  return store;
}
afterEach(() => {
  for (const store of stores.splice(0)) store.dispatch(api.util.resetApiState());
});

const flightFromServer = http.get(`${config.apiUrl}/flights/:number`, ({ params }) =>
  HttpResponse.json({ number: params.number, gate: 'B32' }),
);

test('applies messages from the channel to the cached response', async () => {
  server.use(flightFromServer);
  const socketServer = fakeSocketServer();
  const store = createStore();

  await store.dispatch(flightApi.endpoints.getFlight.initiate('BA117'));
  await waitFor(() =>
    expect(socketServer.received).toEqual([{ type: 'subscribe', channel: 'flight:BA117' }]),
  );
  socketServer.send('flight:BA117', { gate: 'C12' });

  await waitFor(() =>
    expect(flightApi.endpoints.getFlight.select('BA117')(store.getState()).data).toEqual({
      number: 'BA117',
      gate: 'C12',
    }),
  );
});

test('stops listening when the cache entry is removed', async () => {
  server.use(flightFromServer);
  const socketServer = fakeSocketServer();
  const store = createStore();

  await store.dispatch(flightApi.endpoints.getFlight.initiate('BA117'));
  await waitFor(() => expect(socketServer.openConnections()).toBe(1));
  store.dispatch(api.util.resetApiState());

  await waitFor(() => expect(socketServer.openConnections()).toBe(0));
});

test('does not listen when the cache entry is removed before the first response', async () => {
  server.use(http.get(`${config.apiUrl}/flights/:number`, () => delay('infinite')));
  const socketServer = fakeSocketServer();
  const store = createStore();

  void store.dispatch(flightApi.endpoints.getFlight.initiate('BA117'));
  store.dispatch(api.util.resetApiState());
  await new Promise((resolve) => setTimeout(resolve, 50));

  expect(socketServer.attemptTimes).toEqual([]);
});
