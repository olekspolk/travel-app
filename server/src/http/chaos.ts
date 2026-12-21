import { setTimeout as delay } from 'node:timers/promises';

import {
  Inject,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { ApiError } from '@travel-app/contract';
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

export const unavailable: ApiError = { error: 'unavailable' };

/** Waits out the latency, then tells whether this request fails on purpose with a 503. */
export async function failsOnPurpose(chaos: Chaos): Promise<boolean> {
  if (chaos.latencyMs > 0) await delay(chaos.latencyMs);
  return Math.random() < chaos.errorRate;
}

/** Delays every answer, and fails its share of requests before they reach the market. */
@Injectable()
export class ChaosInterceptor implements NestInterceptor {
  constructor(@Inject(CHAOS) private readonly chaos: Chaos) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    if (!(await failsOnPurpose(this.chaos))) return next.handle();
    context.switchToHttp().getResponse<Response>().status(503);
    return of(unavailable);
  }
}
