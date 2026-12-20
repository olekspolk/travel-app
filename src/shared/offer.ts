import type { Offer, Price, Segment } from '@contrail/contract';

/** An offer's first and last segment; the contract gives every offer at least one. */
export function endsOf(offer: Offer): { first: Segment; last: Segment } {
  const first = offer.segments[0];
  const last = offer.segments.at(-1);
  if (!first || !last) throw new Error('An offer has at least one segment.');
  return { first, last };
}

/** The day an offer departs, on the clock of its first airport: "2027-01-15". */
export const dateOf = (offer: Offer): string =>
  endsOf(offer).first.departure.at.slice(0, 'YYYY-MM-DD'.length);

/**
 * An offer's price change (GLOSSARY.md), in minor units: how far its price moved from `since`.
 * 0 while it hasn't moved, and for an offer that sold out.
 */
export function priceChangeOf(offer: Offer, since: Price): number {
  if (offer.status === 'sold-out') return 0;
  return offer.price.amount - since.amount;
}

/** The newer of two copies of an offer: only a newer copy replaces the one shown. */
export function newerOffer(shown: Offer | undefined, arrived: Offer): Offer {
  return shown && shown.version >= arrived.version ? shown : arrived;
}
