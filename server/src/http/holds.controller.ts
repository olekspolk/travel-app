import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { HoldRequestSchema } from '@travel-app/contract';
import type { Response } from 'express';

import type { HoldResult } from '../market/holds';
import type { Market } from '../market/market';
import { MARKET } from '../market/market.module';
import { failed, fieldOf, invalid, notFound } from './replies';

function replyTo(response: Response, result: HoldResult) {
  switch (result.kind) {
    case 'created':
      return result.hold;
    case 'repeated':
      response.status(200);
      return result.hold;
    case 'not-found':
      return notFound(response);
    case 'key-reused':
      return failed(response, 422, { error: 'idempotency-key-reused' });
    case 'sold-out':
      return failed(response, 409, { error: 'sold-out' });
    case 'price-changed':
      return failed(response, 409, { error: 'price-changed', price: result.price });
  }
}

@Controller('api/holds')
export class HoldsController {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  @Post()
  place(
    @Headers('idempotency-key') key: unknown,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (typeof key !== 'string' || key === '') return invalid(response, 'Idempotency-Key');
    const hold = HoldRequestSchema.safeParse(body);
    if (!hold.success) return invalid(response, fieldOf(hold.error.issues, 'body'));
    return replyTo(response, this.market.placeHold({ ...hold.data, key }));
  }

  @Get()
  list(@Query('offerId') offerId: unknown, @Res({ passthrough: true }) response: Response) {
    if (typeof offerId !== 'string') return invalid(response, 'offerId');
    return this.market.holdsOf(offerId);
  }

  @Get(':holdId')
  find(@Param('holdId') holdId: string, @Res({ passthrough: true }) response: Response) {
    return this.market.hold(holdId) ?? notFound(response);
  }

  @Delete(':holdId')
  @HttpCode(204)
  release(@Param('holdId') holdId: string, @Res({ passthrough: true }) response: Response) {
    if (this.market.releaseHold(holdId) === 'not-found') return notFound(response);
    return undefined;
  }
}
