import { Controller, Get, Inject, Query, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { Market } from '../market/market';
import { invalid } from './replies';
import { MARKET } from './tokens';

@Controller('api/airports')
export class AirportsController {
  constructor(@Inject(MARKET) private readonly market: Market) {}

  @Get()
  find(@Query('q') query: unknown, @Res({ passthrough: true }) response: Response) {
    if (typeof query !== 'string') return invalid(response, 'q');
    return this.market.airports(query);
  }
}
