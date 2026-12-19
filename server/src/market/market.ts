import type { Airport, Currency, Offer, Search, SearchQuery } from '@contrail/contract';

import { findAirports } from './airports';
import { createChannels } from './channels';
import { createFlightBook } from './flight-book';
import { offerIdOf, searchIdOf, searchOfOfferId } from './offers';
import { scheduleOf } from './schedules';
import { checkSearch } from './search-rules';
import { nextWait } from './simulator';

type SearchResult =
  { kind: 'found'; search: Search } | { kind: 'invalid'; field: keyof SearchQuery };

/** The mock API's fares and the simulation that moves them (docs/specs/mock-api.md). */
export type Market = {
  /** Airports matching what a traveller typed: a code, or the start of a city or name word. */
  airports(query: string): Airport[];
  /** Offers for a search, which the market then keeps changing and sends on `search:<searchId>`. */
  search(query: SearchQuery): SearchResult;
  /** The offer as it stands now, found by its id alone (deep links, saved flights). */
  offer(offerId: string, currency: Currency): Offer | undefined;
  /** Listens to a channel: `search:<searchId>`, `offer:<offerId>:<currency>`. Returns a function that stops. */
  on(channel: string, listener: (data: unknown) => void): () => void;
  /** Stops the market's timers. */
  close(): void;
};

export function createMarket(): Market {
  const channels = createChannels();
  const flights = createFlightBook(channels.send);

  let timer = setTimeout(function tick() {
    flights.changeSome();
    timer = setTimeout(tick, nextWait());
  }, nextWait());

  return {
    airports: findAirports,
    search(query) {
      const check = checkSearch(query, new Date());
      if (check.kind === 'invalid') return check;
      const scheduled = check.kind === 'published' ? scheduleOf(query.from, query.to) : [];
      const searchId = searchIdOf(query);
      const offers = scheduled.map((flight) => flights.offerOf(flight, query));
      for (const flight of scheduled) flights.watch(flight, query, searchId);
      return { kind: 'found', search: { searchId, offers } };
    },
    offer(offerId, currency) {
      const query = searchOfOfferId(offerId, currency);
      if (!query) return undefined;
      const flight = scheduleOf(query.from, query.to).find(
        (each) => offerIdOf(each, query) === offerId,
      );
      return flight && flights.offerOf(flight, query);
    },
    on: channels.on,
    close: () => {
      clearTimeout(timer);
    },
  };
}
