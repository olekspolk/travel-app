import { Controller, Get, Inject, Param, Query, Res } from '@nestjs/common';
import { CurrencySchema, SearchQuerySchema } from '@travel-app/contract';
import type { Response } from 'express';

import type { Market } from '../market/market';
import { MARKET } from '../market/market.module';
import { failed, fieldOf, invalid, notFound } from './replies';

@Controller('api/offers')
export class OffersController {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  @Get()
  search(@Query() query: unknown, @Res({ passthrough: true }) response: Response) {
    const parsed = SearchQuerySchema.safeParse(query);
    if (!parsed.success) {
      const field = SearchQuerySchema.keyof().parse(fieldOf(parsed.error.issues, ''));
      return failed(response, 400, { error: 'invalid-search', field });
    }
    const result = this.market.search(parsed.data);
    if (result.kind === 'invalid') {
      return failed(response, 400, { error: 'invalid-search', field: result.field });
    }
    return result.search;
  }

  @Get(':offerId')
  offer(
    @Param('offerId') offerId: string,
    @Query('currency') currency: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const parsed = CurrencySchema.safeParse(currency);
    if (!parsed.success) return invalid(response, 'currency');
    return this.market.offer(offerId, parsed.data) ?? notFound(response);
  }
}
