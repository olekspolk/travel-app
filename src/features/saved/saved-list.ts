import { OfferSchema, type SavedFlight } from '@contrail/contract';

import { newerOffer } from '@/shared';

/** What a request still on its way makes of a flight. */
export type Change = { kind: 'saved'; flight: SavedFlight } | { kind: 'removed' };

/** The saved flights as the API last told them, and the changes it hasn't answered yet. */
export type SavedList = {
  flights: SavedFlight[];
  /** By offer id: one request per offer at a time. */
  changes: Partial<Record<string, Change>>;
};

const byNewest = (a: SavedFlight, b: SavedFlight) => Date.parse(b.savedAt) - Date.parse(a.savedAt);

/** The flights once the API accepts the change; one put back goes to its place. */
export function withChange(flights: SavedFlight[], offerId: string, change: Change): SavedFlight[] {
  const others = flights.filter(({ offer }) => offer.id !== offerId);
  return change.kind === 'removed' ? others : [change.flight, ...others].sort(byNewest);
}

/** The flights the traveller sees: a change shows before the API answers. */
export const shownFlights = ({ flights, changes }: SavedList): SavedFlight[] =>
  Object.entries(changes).reduce(
    (shown, [offerId, change]) => (change ? withChange(shown, offerId, change) : shown),
    flights,
  );

/** Puts a change the market sent in place of its offer, unless the offer shown is newer. */
export function applyOfferChange({ flights }: SavedList, data: unknown) {
  const { data: changed } = OfferSchema.safeParse(data);
  const flight = changed && flights.find(({ offer }) => offer.id === changed.id);
  if (flight) flight.offer = newerOffer(flight.offer, changed);
}

/** Takes the loaded flights, but the offers the market changed since, and the changes under way. */
export function takeLoaded(shown: SavedList, loaded: SavedList) {
  const shownById = new Map(shown.flights.map(({ offer }) => [offer.id, offer]));
  shown.flights = loaded.flights.map((flight) => ({
    ...flight,
    offer: newerOffer(shownById.get(flight.offer.id), flight.offer),
  }));
}
