import type { Offer, Price, Segment } from '@contrail/contract';

/** An offer's first and last segment; the contract gives every offer at least one. */
export function endsOf(offer: Offer): { first: Segment; last: Segment } {
  const first = offer.segments[0];
  const last = offer.segments.at(-1);
  if (!first || !last) throw new Error('An offer has at least one segment.');
  return { first, last };
}

/**
 * An offer's price change (GLOSSARY.md), in minor units: how far its price moved since the search
 * first loaded it. 0 while it hasn't moved, and for an offer that sold out.
 */
export function priceChangeOf(offer: Offer, firstPrice: Price | undefined): number {
  if (!firstPrice || offer.status === 'sold-out') return 0;
  return offer.price.amount - firstPrice.amount;
}
