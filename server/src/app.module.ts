import { Module } from '@nestjs/common';

import { ApiModule } from './http/api.module';
import { SocketModule } from './socket/socket.module';

/** The mock API: REST under /api and live updates on /socket, on one port. */
@Module({ imports: [ApiModule, SocketModule] })
export class AppModule {}
