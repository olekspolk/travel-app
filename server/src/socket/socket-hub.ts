import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';

import { SocketRequestSchema, type SocketMessage, type SocketRequest } from '@contrail/contract';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';

import type { Market } from '../market/market';

/** The socket of docs/adr/0002-realtime-over-websocket.md, fed by the market's channels. */
export type SocketHub = {
  /** Takes over an HTTP upgrade request; the caller picks which ones (`/socket`). */
  upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void;
  /** Closes every client's connection. */
  close(): void;
};

/** A frame the client sent, or `undefined` for one that breaks the protocol. */
function requestOf(frame: RawData): SocketRequest | undefined {
  try {
    return SocketRequestSchema.parse(JSON.parse(frame.toString()));
  } catch {
    return undefined;
  }
}

function serve(market: Market, client: WebSocket) {
  const subscriptions = new Map<string, () => void>();
  const forward = (channel: string) => (data: unknown) => {
    const message: SocketMessage = { channel, data };
    client.send(JSON.stringify(message));
  };

  client.on('message', (frame) => {
    const request = requestOf(frame);
    if (!request) return;
    const { type, channel } = request;
    if (type === 'subscribe' && !subscriptions.has(channel)) {
      subscriptions.set(channel, market.on(channel, forward(channel)));
    }
    if (type === 'unsubscribe') {
      subscriptions.get(channel)?.();
      subscriptions.delete(channel);
    }
  });
  client.on('close', () => {
    for (const stop of subscriptions.values()) stop();
    subscriptions.clear();
  });
}

export function createSocketHub(market: Market): SocketHub {
  const server = new WebSocketServer({ noServer: true });
  server.on('connection', (client) => serve(market, client));

  return {
    upgrade(request, socket, head) {
      server.handleUpgrade(request, socket, head, (client) => server.emit('connection', client));
    },
    close() {
      for (const client of server.clients) client.terminate();
      server.close();
    },
  };
}
