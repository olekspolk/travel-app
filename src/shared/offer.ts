import type { Offer, Segment } from '@contrail/contract';

/** An offer's first and last segment; the contract gives every offer at least one. */
export function endsOf(offer: Offer): { first: Segment; last: Segment } {
  const first = offer.segments[0];
  const last = offer.segments.at(-1);
  if (!first || !last) throw new Error('An offer has at least one segment.');
  return { first, last };
}

/** The newer of two copies of an offer: only a newer copy replaces the one shown. */
export function newerOffer(shown: Offer | undefined, arrived: Offer): Offer {
  return shown && shown.version >= arrived.version ? shown : arrived;
}
