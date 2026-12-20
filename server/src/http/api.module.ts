import { Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import { createMarket, type Market } from '../market/market';
import { AirportsController } from './airports.controller';
import { CHAOS, ChaosInterceptor, chaosOf } from './chaos';
import { HoldsController } from './holds.controller';
import { UnservedRequestFilter } from './unserved-request.filter';
import { OffersController } from './offers.controller';
import { SavedController } from './saved.controller';
import { MARKET } from './tokens';

// The market forgets its offers' versions when the server stops. It adds far fewer than one a
// second, so counting from the clock starts every run above the last.
const secondsSinceEpoch = () => Math.floor(Date.now() / 1_000);

/** The REST API over one market (docs/specs/mock-api.md). */
@Module({
  controllers: [AirportsController, OffersController, HoldsController, SavedController],
  providers: [
    { provide: MARKET, useFactory: () => createMarket(secondsSinceEpoch()) },
    { provide: APP_FILTER, useClass: UnservedRequestFilter },
    { provide: CHAOS, useFactory: () => chaosOf(process.env) },
    { provide: APP_INTERCEPTOR, useClass: ChaosInterceptor },
  ],
  exports: [MARKET],
})
export class ApiModule implements OnApplicationShutdown {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  onApplicationShutdown() {
    this.market.close();
  }
}
