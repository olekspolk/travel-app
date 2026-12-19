import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

const port = Number(process.env.PORT ?? 3000);
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
await app.listen(port);
process.stdout.write(
  `Mock API on http://localhost:${port}, socket on ws://localhost:${port}/socket\n`,
);
