import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import { MarketModule } from '../market/market.module';
import { AirportsController } from './airports.controller';
import { CHAOS, ChaosInterceptor, chaosOf } from './chaos';
import { HoldsController } from './holds.controller';
import { OffersController } from './offers.controller';
import { SavedController } from './saved.controller';
import { UnservedRequestFilter } from './unserved-request.filter';

/** The REST API over the market (docs/specs/mock-api.md). */
@Module({
  imports: [MarketModule],
  controllers: [AirportsController, OffersController, HoldsController, SavedController],
  providers: [
    { provide: APP_FILTER, useClass: UnservedRequestFilter },
    { provide: CHAOS, useFactory: () => chaosOf(process.env) },
    { provide: APP_INTERCEPTOR, useClass: ChaosInterceptor },
  ],
})
export class ApiModule {}
