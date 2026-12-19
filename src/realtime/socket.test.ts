import { waitFor } from '@testing-library/react-native';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';

import { Socket } from './socket';

const subscribeMessage = (channel: string) => ({ type: 'subscribe', channel });
const unsubscribeMessage = (channel: string) => ({ type: 'unsubscribe', channel });

let socket: Socket;
const subscriptions: (() => void)[] = [];

// Ends every subscription, which closes the connection, so nothing outlives the test.
function subscribe(channel: string, listener: (data: unknown) => void = () => undefined) {
  const unsubscribe = socket.subscribe(channel, listener);
  subscriptions.push(unsubscribe);
  return unsubscribe;
}

beforeEach(() => {
  socket = new Socket(config.socketUrl);
});
afterEach(() => {
  for (const unsubscribe of subscriptions.splice(0)) unsubscribe();
});

test('delivers the data of messages on the subscribed channel only', async () => {
  const server = fakeSocketServer();
  const updates: unknown[] = [];

  subscribe('flight:BA117', (data) => updates.push(data));
  await waitFor(() => expect(server.received).toEqual([subscribeMessage('flight:BA117')]));
  server.send('flight:LH400', { gate: 'Z50' });
  server.send('flight:BA117', { gate: 'B32' });

  await waitFor(() => expect(updates).toEqual([{ gate: 'B32' }]));
});

test('ignores frames that break the protocol', async () => {
  const server = fakeSocketServer();
  const updates: unknown[] = [];

  subscribe('flight:BA117', (data) => updates.push(data));
  await waitFor(() => expect(server.received).toHaveLength(1));
  server.sendFrame('not json');
  server.sendFrame(JSON.stringify({ data: { gate: 'A1' } }));
  server.send('flight:BA117', { gate: 'B32' });

  await waitFor(() => expect(updates).toEqual([{ gate: 'B32' }]));
});

test('shares one server subscription among listeners of a channel', async () => {
  const server = fakeSocketServer();

  const stopFirst = subscribe('trip:42');
  const stopSecond = subscribe('trip:42');
  subscribe('trip:7');
  await waitFor(() => expect(server.received).toHaveLength(2));
  stopFirst();
  stopSecond();

  await waitFor(() =>
    expect(server.received).toEqual([
      subscribeMessage('trip:42'),
      subscribeMessage('trip:7'),
      unsubscribeMessage('trip:42'),
    ]),
  );
});

test('closes the connection when the last subscription ends and opens a new one for the next', async () => {
  const server = fakeSocketServer();

  const stop = subscribe('trip:42');
  await waitFor(() => expect(server.openConnections()).toBe(1));
  stop();
  await waitFor(() => expect(server.openConnections()).toBe(0));
  subscribe('trip:7');

  await waitFor(() =>
    expect(server.received).toEqual([subscribeMessage('trip:42'), subscribeMessage('trip:7')]),
  );
  expect(server.attemptTimes).toHaveLength(2);
});

test('reconnects after a drop and subscribes again to every channel', async () => {
  jest.useFakeTimers();
  const server = fakeSocketServer();

  subscribe('trip:42');
  subscribe('trip:7');
  await jest.advanceTimersByTimeAsync(0);
  server.goDown();
  server.restart();
  await jest.advanceTimersByTimeAsync(1_000);

  expect(server.received).toEqual([
    subscribeMessage('trip:42'),
    subscribeMessage('trip:7'),
    subscribeMessage('trip:42'),
    subscribeMessage('trip:7'),
  ]);
});

test('retries after 1 s, doubling the wait up to 30 s while the server is down', async () => {
  jest.useFakeTimers();
  const server = fakeSocketServer();
  server.goDown();

  subscribe('trip:42');
  await jest.advanceTimersByTimeAsync(91_000);

  const waits = server.attemptTimes.slice(1).map((time, i) => time - (server.attemptTimes[i] ?? 0));
  expect(waits).toEqual([1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000]);
});

test('reports its connection as it opens, drops and comes back', async () => {
  jest.useFakeTimers();
  const server = fakeSocketServer();
  const statuses: string[] = [];
  socket.onStatusChange((status) => statuses.push(status));

  subscribe('trip:42');
  await jest.advanceTimersByTimeAsync(0);
  server.goDown();
  await jest.advanceTimersByTimeAsync(0);
  server.restart();
  await jest.advanceTimersByTimeAsync(1_000);

  expect(statuses).toEqual(['connecting', 'open', 'reconnecting', 'open']);
});

test('reports a first connection that fails as reconnecting', async () => {
  jest.useFakeTimers();
  const server = fakeSocketServer();
  server.goDown();
  const statuses: string[] = [];
  socket.onStatusChange((status) => statuses.push(status));

  subscribe('trip:42');
  await jest.advanceTimersByTimeAsync(0);
  expect(statuses).toEqual(['connecting', 'reconnecting']);
  server.restart();
  await jest.advanceTimersByTimeAsync(1_000);

  expect(statuses).toEqual(['connecting', 'reconnecting', 'open']);
});

test('reports a connection no subscription needs as idle', async () => {
  fakeSocketServer();
  const statuses: string[] = [];
  socket.onStatusChange((status) => statuses.push(status));

  const unsubscribe = subscribe('trip:42');
  await waitFor(() => expect(statuses).toEqual(['connecting', 'open']));
  unsubscribe();

  expect(socket.status).toBe('idle');
  expect(statuses).toEqual(['connecting', 'open', 'idle']);
});

test('stops reporting to a listener that stopped listening', async () => {
  fakeSocketServer();
  const statuses: string[] = [];
  const stop = socket.onStatusChange((status) => statuses.push(status));

  stop();
  subscribe('trip:42');
  await waitFor(() => expect(socket.status).toBe('open'));

  expect(statuses).toEqual([]);
});
