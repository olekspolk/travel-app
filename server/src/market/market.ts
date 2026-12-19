import type {
  Airport,
  Currency,
  Hold,
  HoldRequest,
  Offer,
  SavedFlight,
  Search,
  SearchQuery,
} from '@contrail/contract';

import { findAirports } from './airports';
import { createChannels } from './channels';
import { createFlightBook } from './flight-book';
import { createHolds, type HoldResult } from './holds';
import { searchIdOf } from './offers';
import { createSavedFlights } from './saved';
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
  /** Saves an offer with its current Basic price, which the first save keeps. */
  save(offerId: string): 'saved' | 'not-found';
  /** Forgets a saved flight; one that was never saved is fine too. */
  unsave(offerId: string): void;
  /** Saved flights, newest first, in the currency. */
  saved(currency: Currency): SavedFlight[];
  /**
   * Listens to a channel: `search:<searchId>`, `offer:<offerId>:<currency>` or `hold:<holdId>`.
   * A hold that already ended is sent at once. Returns a function that stops listening.
   */
  /** Fixes a fare's price for 20 minutes. A repeated `key` answers with the hold it made. */
  placeHold(request: HoldRequest & { key: string }): HoldResult;
  hold(holdId: string): Hold | undefined;
  /** Ends an active hold early and gives its seats back. */
  releaseHold(holdId: string): 'released' | 'not-found';
  on(channel: string, listener: (data: unknown) => void): () => void;
  /** Stops the market's timers. */
  close(): void;
};

export function createMarket(): Market {
  const channels = createChannels();
  const flights = createFlightBook(channels.send);
  const holds = createHolds(flights, channels.send);
  const saved = createSavedFlights(flights);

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
    offer: flights.findOffer,
    placeHold: holds.place,
    hold: holds.find,
    releaseHold: holds.release,
    save: saved.save,
    unsave: saved.unsave,
    saved: saved.list,
    on(channel, listener) {
      const stop = channels.on(channel, listener);
      const ended = holds.endedOn(channel);
      if (ended) listener(ended);
      return stop;
    },
    close: () => {
      clearTimeout(timer);
      holds.close();
    },
  };
}
