import { OfferSchema, type SavedFlight } from '@travel-app/contract';

import { newerOffer, newestOf } from '@/shared';

/** What a request still on its way makes of a flight. */
export type Change = { kind: 'saved' | 'restored'; flight: SavedFlight } | { kind: 'removed' };

/** The saved flights as the API last told them, and the changes it hasn't answered yet. */
export type SavedList = {
  flights: SavedFlight[];
  /** By offer id: one request per offer at a time. */
  changes: Partial<Record<string, Change>>;
};

const byNewest = (a: SavedFlight, b: SavedFlight) => Date.parse(b.savedAt) - Date.parse(a.savedAt);

/** The flights once the API accepts the change: one just saved goes first, one put back to its place. */
export function withChange(flights: SavedFlight[], offerId: string, change: Change): SavedFlight[] {
  const others = flights.filter(({ offer }) => offer.id !== offerId);
  switch (change.kind) {
    case 'removed':
      return others;
    // Its time is this phone's, whose clock may be behind the API's.
    case 'saved':
      return [change.flight, ...others];
    case 'restored':
      return [change.flight, ...others].sort(byNewest);
  }
}

/** The flights the traveller sees: a change shows before the API answers. */
export const shownFlights = ({ flights, changes }: SavedList): SavedFlight[] =>
  Object.entries(changes).reduce(
    (shown, [offerId, change]) => (change ? withChange(shown, offerId, change) : shown),
    flights,
  );

const isCheaper = ({ offer, savedPrice }: SavedFlight) => offer.price.amount < savedPrice.amount;

/** The flights on sale whose price was at the saved one or above in `before`, and is now below it. */
export function newlyCheaper(flights: SavedFlight[], before: SavedFlight[]): SavedFlight[] {
  const notCheaper = new Set(
    before.filter((each) => !isCheaper(each)).map(({ offer }) => offer.id),
  );
  return flights.filter(
    (flight) =>
      isCheaper(flight) && notCheaper.has(flight.offer.id) && flight.offer.status === 'available',
  );
}

/** Whether a request to save, remove or restore the offer is still on its way. */
export const isPending = ({ changes }: SavedList, offerId: string): boolean =>
  changes[offerId] !== undefined;

/** Puts a change the market sent in place of its offer, unless the offer shown is newer. */
export function applyOfferChange({ flights }: SavedList, data: unknown) {
  const { data: changed } = OfferSchema.safeParse(data);
  const flight = changed && flights.find(({ offer }) => offer.id === changed.id);
  if (flight) flight.offer = newerOffer(flight.offer, changed);
}

/** Takes the loaded flights, but the offers the market changed since, and the changes under way. */
export function takeLoaded(shown: SavedList, loaded: SavedList) {
  const newest = newestOf(shown.flights.map(({ offer }) => offer));
  shown.flights = loaded.flights.map((flight) => ({ ...flight, offer: newest(flight.offer) }));
}
