import {
  FareIdSchema,
  type Cabin,
  type Currency,
  type Fare,
  type FareId,
  type Price,
} from '@travel-app/contract';

/** What Standard and Flex cost on top of Basic, per adult, in CAD cents. */
const FARE_EXTRA: Record<FareId, number> = { basic: 0, standard: 6600, flex: 20000 };
/** Cabin price over the economy price, in tenths. */
const CABIN_TENTHS: Record<Cabin, number> = { economy: 10, 'premium-economy': 16, business: 30 };
/** USD cents per 100 CAD cents. */
const USD_PER_100_CAD = 73;

/** CAD cents in the currency, rounded half up to the cent. */
export function inCurrency(cad: number, currency: Currency): Price {
  const amount = currency === 'CAD' ? cad : Math.floor((cad * USD_PER_100_CAD + 50) / 100);
  return { amount, currency };
}

/**
 * Basic, Standard and Flex for all adults in the request's currency, from the Basic economy
 * price of one adult in CAD cents.
 */
export function faresOf(
  economyPrice: number,
  request: { cabin: Cabin; adults: number; currency: Currency },
): Fare[] {
  const basic = Math.round((economyPrice * CABIN_TENTHS[request.cabin]) / 1000) * 100;
  return FareIdSchema.options.map((id) => ({
    id,
    price: inCurrency((basic + FARE_EXTRA[id]) * request.adults, request.currency),
  }));
}
