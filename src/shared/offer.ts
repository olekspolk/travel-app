import type { Offer, Segment } from '@travel-app/contract';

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

/** The newer of two copies of an offer: only a newer copy replaces the one shown. */
export function newerOffer(shown: Offer | undefined, arrived: Offer): Offer {
  return shown && shown.version >= arrived.version ? shown : arrived;
}

/** Takes an offer just loaded, unless the market has changed it since: then the one shown stays. */
export function newestOf(shown: Offer[]): (loaded: Offer) => Offer {
  const shownById = new Map(shown.map((offer) => [offer.id, offer]));
  return (loaded) => newerOffer(shownById.get(loaded.id), loaded);
}
