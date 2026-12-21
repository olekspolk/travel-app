import type { Offer } from '@travel-app/contract';

import { endsOf } from '@/shared';

/** How the offers can be listed (GLOSSARY.md: Order), in the order the picker shows them. */
export const ORDERS = ['best', 'cheapest', 'fastest'] as const;
export type Order = (typeof ORDERS)[number];

type Compare = (a: Offer, b: Offer) => number;

const departureOf = (offer: Offer) => new Date(endsOf(offer).first.departure.at).getTime();

const byStops: Compare = (a, b) => a.stops - b.stops;
const byPrice: Compare = (a, b) => a.price.amount - b.price.amount;
const byDuration: Compare = (a, b) => a.durationMinutes - b.durationMinutes;
const byDeparture: Compare = (a, b) => departureOf(a) - departureOf(b);

const comparisons: Record<Order, Compare[]> = {
  best: [byStops, byPrice, byDeparture],
  cheapest: [byPrice, byDeparture],
  fastest: [byDuration, byDeparture],
};

/** The offers in `order`, as a new array. */
export function orderOffers(offers: readonly Offer[], order: Order): Offer[] {
  const compare: Compare = (a, b) => {
    for (const each of comparisons[order]) {
      const result = each(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };
  return [...offers].sort(compare);
}
