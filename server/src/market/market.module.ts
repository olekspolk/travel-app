import { Inject, Module, type OnApplicationShutdown } from '@nestjs/common';

import { createMarket, type Market } from './market';

/** The process's one market, injected with `@Inject(MARKET)`. */
export const MARKET = Symbol('Market');

// The market forgets its offers' versions when the server stops. It adds far fewer than one a
// second, so counting from the clock starts every run above the last.
const secondsSinceEpoch = () => Math.floor(Date.now() / 1_000);

/** The one market that the REST API and the socket share. */
@Module({
  providers: [{ provide: MARKET, useFactory: () => createMarket(secondsSinceEpoch()) }],
  exports: [MARKET],
})
export class MarketModule implements OnApplicationShutdown {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  onApplicationShutdown() {
    this.market.close();
  }
}
