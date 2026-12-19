import { Inject, Module, type OnApplicationShutdown } from '@nestjs/common';

import { createMarket, type Market } from '../market/market';
import { AirportsController } from './airports.controller';
import { OffersController } from './offers.controller';
import { MARKET } from './tokens';

/** The REST API over one market (docs/specs/mock-api.md). */
@Module({
  controllers: [AirportsController, OffersController],
  providers: [{ provide: MARKET, useFactory: createMarket }],
})
export class ApiModule implements OnApplicationShutdown {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  onApplicationShutdown() {
    this.market.close();
  }
}
