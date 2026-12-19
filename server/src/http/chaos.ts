import type { ApiError } from '@contrail/contract';
import {
  Inject,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { of } from 'rxjs';
import { z } from 'zod';

/** How the mock API misbehaves on purpose: `MOCK_LATENCY_MS` and `MOCK_ERROR_RATE`. */
export type Chaos = { latencyMs: number; errorRate: number };

/** The `Chaos` the API runs with, injected with `@Inject(CHAOS)`. */
export const CHAOS = Symbol('Chaos');

const ChaosSchema = z
  .object({
    MOCK_LATENCY_MS: z.coerce.number().int().min(0).default(0),
    MOCK_ERROR_RATE: z.coerce.number().min(0).max(1).default(0),
  })
  .transform((env): Chaos => ({ latencyMs: env.MOCK_LATENCY_MS, errorRate: env.MOCK_ERROR_RATE }));

/** The chaos the environment asks for; none when it asks for none. */
export const chaosOf = (env: NodeJS.ProcessEnv) => ChaosSchema.parse(env);

const delay = (milliseconds: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** Delays every answer, and fails its share of requests before they reach the market. */
@Injectable()
export class ChaosInterceptor implements NestInterceptor {
  constructor(@Inject(CHAOS) private readonly chaos: Chaos) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    await delay(this.chaos.latencyMs);
    if (Math.random() < this.chaos.errorRate) {
      const error: ApiError = { error: 'unavailable' };
      context.switchToHttp().getResponse<Response>().status(503);
      return of(error);
    }
    return next.handle();
  }
}
