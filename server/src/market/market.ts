import {
  searchIdOf,
  type Airport,
  type Currency,
  type Hold,
  type HoldRequest,
  type Offer,
  type SavedFlight,
  type Search,
  type SearchQuery,
} from '@travel-app/contract';

import { findAirports } from './airports';
import { createChannels, offerIdOfChannel } from './channels';
import { createFlightBook } from './flight-book';
import { createHolds, type HoldResult } from './holds';
import { createSavedFlights } from './saved';
import { scheduleOf } from './schedules';
import { checkSearch } from './search-rules';
import { nextWait } from './market-moves';

type SearchResult =
  { kind: 'found'; search: Search } | { kind: 'invalid'; field: keyof SearchQuery };

/** The mock API's fares and the simulation that moves them (docs/specs/mock-api.md). */
export type Market = {
  /**
   * Airports matching every word a traveller typed: the start of a code, or of a city or name word.
   * An empty query gives the popular ones.
   */
  airports(query: string): Airport[];
  /** Offers for a search, which the market then keeps changing and sends on `search:<searchId>`. */
  search(query: SearchQuery): SearchResult;
  /** The offer as it stands now, found by its id alone (deep links, saved flights). */
  offer(offerId: string, currency: Currency): Offer | undefined;
  /** Saves an offer with its current Basic price, which the first save keeps. */
  save(offerId: string): 'saved' | 'not-found';
  /** Forgets a saved flight; one that was never saved is fine too. */
  unsave(offerId: string): void;
  /** Puts a removed flight back in its place, with the price and time it was first saved with. */
  restore(offerId: string): 'saved' | 'not-found';
  /** Saved flights, newest first, in the currency. */
  saved(currency: Currency): SavedFlight[];
  /** Fixes a fare's price for 20 minutes. A repeated `key` answers with the hold it made. */
  placeHold(request: HoldRequest & { key: string }): HoldResult;
  hold(holdId: string): Hold | undefined;
  /** An offer's active holds, newest first. */
  holdsOf(offerId: string): Hold[];
  /** Ends an active hold early and gives its seats back. */
  releaseHold(holdId: string): 'released' | 'not-found';
  /**
   * Listens to a channel named by `channelOf` from the contract. Its offers that already changed
   * and a hold that already ended are sent at once. Returns a function that stops listening.
   */
  on(channel: string, listener: (data: unknown) => void): () => void;
  /** Stops the market's timers. */
  close(): void;
};

/**
 * Offers start at `firstVersion`. A market that replaces an earlier one needs a higher one, or
 * clients take its offers for older copies.
 */
export function createMarket(firstVersion = 0): Market {
  const channels = createChannels();
  const flights = createFlightBook(channels, firstVersion);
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
      const offers = scheduled.map((flight) => flights.offerFor(flight, query));
      for (const flight of scheduled) flights.watch(flight, query, searchId);
      return { kind: 'found', search: { searchId, offers } };
    },
    offer: flights.findOffer,
    placeHold: holds.place,
    hold: holds.find,
    holdsOf: holds.activeOf,
    releaseHold: holds.release,
    save: saved.save,
    unsave: saved.unsave,
    restore: saved.restore,
    saved: saved.list,
    on(channel, listener) {
      const stop = channels.on(channel, listener);
      const offerId = offerIdOfChannel(channel);
      if (offerId !== undefined) flights.follow(offerId);
      for (const offer of flights.changedOn(channel)) listener(offer);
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
