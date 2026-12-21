import {
  BadRequestException,
  Catch,
  Inject,
  NotFoundException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { ApiError } from '@travel-app/contract';
import type { Response } from 'express';

import { CHAOS, failsOnPurpose, unavailable, type Chaos } from './chaos';

type Unserved = BadRequestException | NotFoundException;

const errorOf = (exception: Unserved): ApiError =>
  exception instanceof NotFoundException
    ? { error: 'not-found' }
    : { error: 'invalid-request', field: exception.cause instanceof URIError ? 'path' : 'body' };

/**
 * Requests that never reach a controller: a path the API doesn't serve, a body that isn't JSON,
 * or a path with a broken percent-encoding. Nest answers them with bodies of its own; this
 * filter answers with the contract's, after the same latency and failures as any request.
 */
@Catch(BadRequestException, NotFoundException)
export class UnservedRequestFilter implements ExceptionFilter<Unserved> {
  constructor(@Inject(CHAOS) private readonly chaos: Chaos) {}

  async catch(exception: Unserved, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (await failsOnPurpose(this.chaos)) response.status(503).json(unavailable);
    else response.status(exception.getStatus()).json(errorOf(exception));
  }
}
