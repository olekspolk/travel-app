import { Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import { createMarket, type Market } from '../market/market';
import { AirportsController } from './airports.controller';
import { CHAOS, ChaosInterceptor, chaosOf } from './chaos';
import { HoldsController } from './holds.controller';
import { MalformedRequestFilter } from './malformed-request.filter';
import { OffersController } from './offers.controller';
import { SavedController } from './saved.controller';
import { MARKET } from './tokens';

/** The REST API over one market (docs/specs/mock-api.md). */
@Module({
  controllers: [AirportsController, OffersController, HoldsController, SavedController],
  providers: [
    { provide: MARKET, useFactory: createMarket },
    { provide: APP_FILTER, useClass: MalformedRequestFilter },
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
