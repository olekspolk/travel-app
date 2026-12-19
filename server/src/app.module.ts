import { Module } from '@nestjs/common';

import { ApiModule } from './http/api.module';
import { LiveUpdates } from './live-updates';

/** The mock API: REST under /api and live updates on /socket, on one port. */
@Module({ imports: [ApiModule], providers: [LiveUpdates] })
export class AppModule {}
