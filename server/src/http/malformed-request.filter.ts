import type { ApiError } from '@contrail/contract';
import {
  BadRequestException,
  Catch,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * A request Express can't parse never reaches a controller: a body that isn't JSON, or a path
 * with a broken percent-encoding. Nest answers it with a 400 of its own; this one answers with
 * the contract's body instead.
 */
@Catch(BadRequestException)
export class MalformedRequestFilter implements ExceptionFilter<BadRequestException> {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const field = exception.cause instanceof URIError ? 'path' : 'body';
    const error: ApiError = { error: 'invalid-request', field };
    host.switchToHttp().getResponse<Response>().status(400).json(error);
  }
}
