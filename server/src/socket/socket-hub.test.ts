// The live-update socket, speaking the protocol of docs/adr/0002-realtime-over-websocket.md.
// Real clients on a random port; the market's own holds cause the changes they receive.

import { createServer, type Server } from 'node:http';

import { HoldSchema, OfferSchema, SocketMessageSchema, type HoldRequest } from '@contrail/contract';
import { WebSocket } from 'ws';

import { createMarket, type Market } from '../market/market';
import { createSocketHub, type SocketHub } from './socket-hub';

// Today is 2026-12-20 at every airport in these tests. Only Date is fake: sockets need real time.
const NOW = new Date('2026-12-20T14:12:00Z');
const offerId = 'YYZ-YVR.2027-01-15.AC115.1.economy';
const offerChannel = `offer:${offerId}:CAD`;
const standard: HoldRequest = {
  offerId,
  fareId: 'standard',
  expectedPrice: { amount: 45500, currency: 'CAD' },
};

let market: Market;
let hub: SocketHub;
let server: Server;
const clients: WebSocket[] = [];

beforeEach(async () => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  market = createMarket();
  // The market sends changes only of offers someone searched for or saved.
  market.search({
    from: 'YYZ',
    to: 'YVR',
    date: '2027-01-15',
    adults: 1,
    cabin: 'economy',
    currency: 'CAD',
  });
  hub = createSocketHub(market);
  server = createServer();
  server.on('upgrade', hub.upgrade);
  await new Promise<void>((resolve) => server.listen(0, resolve));
});
afterEach(async () => {
  for (const client of clients.splice(0)) client.close();
  hub.close();
  await new Promise((resolve) => server.close(resolve));
  market.close();
});

/** A connected client and every message it receives, parsed by the protocol's schema. */
async function connect() {
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('The server is not on TCP.');
  const client = new WebSocket(`ws://localhost:${address.port}/socket`);
  clients.push(client);
  const received: { channel: string; data: unknown }[] = [];
  client.on('message', (frame: Buffer) => {
    received.push(SocketMessageSchema.parse(JSON.parse(frame.toString())));
  });
  await new Promise((resolve) => client.once('open', resolve));
  return { client, received };
}

const send = (client: WebSocket, frame: unknown) => client.send(JSON.stringify(frame));

/**
 * Waits until the server has handled every frame the client sent and the client has every
 * message sent before: the server answers a ping after the frames before it, in order.
 */
async function settled(client: WebSocket) {
  client.ping();
  await new Promise((resolve) => client.once('pong', resolve));
}

async function subscribed(channel: string) {
  const connection = await connect();
  send(connection.client, { type: 'subscribe', channel });
  await settled(connection.client);
  return connection;
}

function placeHold(key: string) {
  const result = market.placeHold({ ...standard, key });
  if (result.kind !== 'created') throw new Error(`No hold: ${result.kind}`);
  return result.hold;
}

const seatsLeftIn = (received: { data: unknown }[]) =>
  received.map((message) => OfferSchema.parse(message.data).seatsLeft);

test('sends market changes to clients subscribed to the channel', async () => {
  const { client, received } = await subscribed(offerChannel);

  placeHold('k1');
  await settled(client);

  expect(received.map((message) => message.channel)).toEqual([offerChannel]);
  expect(seatsLeftIn(received)).toEqual([3]);
});

test('sends the same message to every client subscribed to a channel', async () => {
  const first = await subscribed(offerChannel);
  const second = await subscribed(offerChannel);

  placeHold('k1');
  await Promise.all([settled(first.client), settled(second.client)]);

  expect(first.received).toHaveLength(1);
  expect(second.received).toEqual(first.received);
});

test('subscribes a client to a channel once however often it asks', async () => {
  const { client, received } = await subscribed(offerChannel);
  send(client, { type: 'subscribe', channel: offerChannel });
  await settled(client);

  placeHold('k1');
  await settled(client);

  expect(seatsLeftIn(received)).toEqual([3]);
});

test('stops sending a channel to a client that unsubscribed', async () => {
  const { client, received } = await subscribed(offerChannel);
  send(client, { type: 'unsubscribe', channel: offerChannel });
  await settled(client);

  placeHold('k1');
  await settled(client);

  expect(received).toEqual([]);
});

test('ignores frames that break the protocol', async () => {
  const { client, received } = await connect();
  client.send('subscribe me');
  send(client, { type: 'subscribe' });
  send(client, { type: 'dance', channel: offerChannel });
  send(client, { type: 'subscribe', channel: offerChannel });
  await settled(client);

  placeHold('k1');
  await settled(client);

  expect(seatsLeftIn(received)).toEqual([3]);
});

test('sends a hold that is no longer active when a client subscribes to it', async () => {
  const hold = placeHold('k1');
  market.releaseHold(hold.id);

  const { received } = await subscribed(`hold:${hold.id}`);

  expect(received.map((message) => HoldSchema.parse(message.data).status)).toEqual(['released']);
});

test('stops listening to the market for a client that disconnected', async () => {
  const stopped: string[] = [];
  const listen = market.on;
  jest.spyOn(market, 'on').mockImplementation((channel, listener) => {
    const stop = listen(channel, listener);
    return () => {
      stopped.push(channel);
      stop();
    };
  });
  const { client } = await subscribed(offerChannel);

  client.close();
  await new Promise((resolve) => client.once('close', resolve));
  await settled((await connect()).client);

  expect(stopped).toEqual([offerChannel]);
});
