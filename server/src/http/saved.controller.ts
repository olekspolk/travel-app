import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { CurrencySchema } from '@travel-app/contract';
import type { Response } from 'express';

import type { Market } from '../market/market';
import { MARKET } from '../market/market.module';
import { invalid, notFound } from './replies';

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
  @HttpCode(204)
  save(@Param('offerId') offerId: string, @Res({ passthrough: true }) response: Response) {
    if (this.market.save(offerId) === 'not-found') return notFound(response);
    return undefined;
  }

  @Delete(':offerId')
  @HttpCode(204)
  unsave(@Param('offerId') offerId: string) {
    this.market.unsave(offerId);
  }

  @Post(':offerId/restore')
  @HttpCode(204)
  restore(@Param('offerId') offerId: string, @Res({ passthrough: true }) response: Response) {
    if (this.market.restore(offerId) === 'not-found') return notFound(response);
    return undefined;
  }
}
