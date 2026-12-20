import type { Offer, Price } from '@contrail/contract';

/**
 * An offer's price change (GLOSSARY.md), in minor units: how far its price moved since the search
 * first loaded it. 0 while it hasn't moved, and for an offer that sold out.
 */
export function priceChangeOf(offer: Offer, firstPrice: Price | undefined): number {
  if (!firstPrice || offer.status === 'sold-out') return 0;
  return offer.price.amount - firstPrice.amount;
}
