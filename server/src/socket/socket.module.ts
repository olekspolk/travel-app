import { Module } from '@nestjs/common';

import { MarketModule } from '../market/market.module';
import { LiveUpdates } from './live-updates';

/** The market's live updates on /socket. */
@Module({ imports: [MarketModule], providers: [LiveUpdates] })
export class SocketModule {}
