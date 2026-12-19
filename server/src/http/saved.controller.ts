import { CurrencySchema } from '@contrail/contract';
import { Controller, Delete, Get, Inject, Param, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { Market } from '../market/market';
import { empty, invalid, notFound } from './replies';
import { MARKET } from './tokens';

@Controller('api/saved')
export class SavedController {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  @Get()
  list(@Query('currency') currency: unknown, @Res({ passthrough: true }) response: Response) {
    const parsed = CurrencySchema.safeParse(currency);
    if (!parsed.success) return invalid(response, 'currency');
    return this.market.saved(parsed.data);
  }

  @Put(':offerId')
  save(@Param('offerId') offerId: string, @Res({ passthrough: true }) response: Response) {
    if (this.market.save(offerId) === 'not-found') return notFound(response);
    return empty(response);
  }

  @Delete(':offerId')
  unsave(@Param('offerId') offerId: string, @Res({ passthrough: true }) response: Response) {
    this.market.unsave(offerId);
    return empty(response);
  }
}
