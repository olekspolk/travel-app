import type { Airport, Search, SearchQuery } from '@contrail/contract';

import { findAirports } from './airports';
import { offerIdOf, offerOf, type FlightState } from './offers';
import { scheduleOf, type ScheduledFlight } from './schedules';
import { checkSearch } from './search-rules';

type SearchResult =
  { kind: 'found'; search: Search } | { kind: 'invalid'; field: keyof SearchQuery };

/** The mock API's fares and the simulation that moves them (docs/specs/mock-api.md). */
export type Market = {
  /** Airports matching what a traveller typed: a code, or the start of a city or name word. */
  airports(query: string): Airport[];
  search(query: SearchQuery): SearchResult;
  /** Stops the market's timers. */
  close(): void;
};

export function createMarket(): Market {
  const flights = new Map<string, FlightState>();

  function stateOf(flight: ScheduledFlight, query: SearchQuery): FlightState {
    const key = offerIdOf(flight, { ...query, adults: 1, cabin: 'economy' });
    const known = flights.get(key);
    if (known) return known;
    const state = { economyPrice: flight.basePrice, seatsLeft: flight.seats, version: 0 };
    flights.set(key, state);
    return state;
  }

  return {
    airports: findAirports,
    search(query) {
      const check = checkSearch(query, new Date());
      if (check.kind === 'invalid') return check;
      const flights = check.kind === 'published' ? scheduleOf(query.from, query.to) : [];
      const offers = flights.map((flight) => offerOf(flight, stateOf(flight, query), query));
      const searchId = [
        `${query.from}-${query.to}`,
        query.date,
        query.adults,
        query.cabin,
        query.currency,
      ].join('.');
      return { kind: 'found', search: { searchId, offers } };
    },
    close: () => undefined,
  };
}
