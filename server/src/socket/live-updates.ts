import { Server, type IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';

import {
  Inject,
  Injectable,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import type { Market } from '../market/market';
import { MARKET } from '../market/market.module';
import { createSocketHub } from './socket-hub';

/** Puts the socket hub on Nest's HTTP server: upgrades to `/socket` go to it. */
@Injectable()
export class LiveUpdates implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly hub;

  constructor(
    @Inject(HttpAdapterHost) private readonly adapterHost: HttpAdapterHost,
    @Inject(MARKET) market: Market,
  ) {
    this.hub = createSocketHub(market);
  }

  onApplicationBootstrap() {
    const server: unknown = this.adapterHost.httpAdapter.getHttpServer();
    if (!(server instanceof Server)) throw new Error('Live updates need a Node HTTP server.');
    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      if (pathname === '/socket') this.hub.upgrade(request, socket, head);
      else socket.destroy();
    });
  }

  /** Ends the socket connections first: the HTTP server can't close while they are open. */
  beforeApplicationShutdown() {
    this.hub.close();
  }
}
