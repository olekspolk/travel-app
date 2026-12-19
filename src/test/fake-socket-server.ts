import { ws, type WebSocketHandlerConnection } from 'msw';

import { config } from '@/config';

import { server } from './server';

type Client = WebSocketHandlerConnection['client'];

const link = ws.link(config.socketUrl);

/**
 * A fake of the app's WebSocket server that speaks its protocol
 * (docs/adr/0002-realtime-over-websocket.md). Create one per test: it sees
 * only the connections made after it was created.
 */
export function fakeSocketServer() {
  const clients = new Set<Client>();
  const received: unknown[] = [];
  const attemptTimes: number[] = [];
  let isDown = false;

  server.use(
    link.addEventListener('connection', ({ client }) => {
      attemptTimes.push(Date.now());
      if (isDown) {
        client.close(1011, 'Server is down');
        return;
      }
      clients.add(client);
      client.addEventListener('message', (event) => {
        received.push(JSON.parse(String(event.data)));
      });
      client.addEventListener('close', () => {
        clients.delete(client);
      });
    }),
  );

  const sendFrame = (frame: string) => {
    for (const client of clients) client.send(frame);
  };

  return {
    /** Messages the app sent, oldest first. */
    received,
    /** When each connection attempt arrived (`Date.now()`), refused ones included. */
    attemptTimes,
    openConnections: () => clients.size,
    /** Sends `data` on `channel` to every open connection. */
    send(channel: string, data: unknown) {
      sendFrame(JSON.stringify({ channel, data }));
    },
    /** Sends a raw text frame, for example one that breaks the protocol. */
    sendFrame,
    /** Drops every connection and refuses new ones until `restart()`. */
    goDown() {
      isDown = true;
      for (const client of clients) client.close(1011, 'Server is down');
    },
    restart() {
      isDown = false;
    },
  };
}
