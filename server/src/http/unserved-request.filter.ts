import type { ApiError } from '@contrail/contract';
import {
  BadRequestException,
  Catch,
  NotFoundException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Requests that never reach a controller: a path the API doesn't serve, a body that isn't JSON,
 * or a path with a broken percent-encoding. Nest answers them with bodies of its own; this
 * filter answers with the contract's.
 */
@Catch(BadRequestException, NotFoundException)
export class UnservedRequestFilter implements ExceptionFilter<
  BadRequestException | NotFoundException
> {
  catch(exception: BadRequestException | NotFoundException, host: ArgumentsHost) {
    const error: ApiError =
      exception instanceof NotFoundException
        ? { error: 'not-found' }
        : {
            error: 'invalid-request',
            field: exception.cause instanceof URIError ? 'path' : 'body',
          };
    host.switchToHttp().getResponse<Response>().status(exception.getStatus()).json(error);
  }
}
