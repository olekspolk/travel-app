import {
  channelOf,
  CurrencySchema,
  type Currency,
  type Offer,
  type SearchQuery,
} from '@contrail/contract';

import { offerIdOf, offerOf, searchOfOfferId, type FlightState } from './offers';
import { scheduleOf, type ScheduledFlight } from './schedules';
import { change, pickChanged } from './market-moves';

/** A flight someone searched for, with every search and offer it was seen in. */
type Watch = {
  key: string;
  flight: ScheduledFlight;
  searches: Map<string, SearchQuery>;
  offers: Map<string, SearchQuery>;
};

/** Where the flight book sends changes: only to channels someone listens to. */
type Channels = { has(channel: string): boolean; send(channel: string, data: unknown): void };

/** One flight on one date, whatever the adults, cabin and currency. */
const flightKeyOf = (flight: ScheduledFlight, query: SearchQuery) =>
  offerIdOf(flight, { ...query, adults: 1, cabin: 'economy' });

/** Sends a flight's new state on every search and offer channel it was seen in. */
function announce(channels: Channels, { flight, searches, offers }: Watch, state: FlightState) {
  const sendOffer = (channel: string, query: SearchQuery) => {
    if (channels.has(channel)) channels.send(channel, offerOf(flight, state, query));
  };
  for (const [searchId, query] of searches) sendOffer(channelOf.search(searchId), query);
  for (const [offerId, query] of offers) {
    for (const currency of CurrencySchema.options) {
      sendOffer(channelOf.offer(offerId, currency), { ...query, currency });
    }
  }
}

/** The scheduled flight and the search an offer id names. */
function flightOfOffer(offerId: string, currency: Currency) {
  const query = searchOfOfferId(offerId, currency);
  const flight =
    query && scheduleOf(query.from, query.to).find((each) => offerIdOf(each, query) === offerId);
  return query && flight && { query, flight };
}

/** Watches a flight seen in an offer, and in a search if it came from one. */
function addWatch(
  watched: Map<string, Watch>,
  { flight, query, searchId }: { flight: ScheduledFlight; query: SearchQuery; searchId?: string },
) {
  const key = flightKeyOf(flight, query);
  const watch = watched.get(key) ?? { key, flight, searches: new Map(), offers: new Map() };
  if (searchId !== undefined) watch.searches.set(searchId, query);
  watch.offers.set(offerIdOf(flight, query), query);
  watched.set(key, watch);
}

function withSeatsTaken(state: FlightState, seats: number): FlightState {
  return { ...state, seatsLeft: state.seatsLeft - seats, version: state.version + 1 };
}

export type FlightBook = ReturnType<typeof createFlightBook>;

/** The state of every flight seen so far, and who watches it. */
export function createFlightBook(channels: Channels) {
  const states = new Map<string, FlightState>();
  const watched = new Map<string, Watch>();

  function stateOf(key: string, flight: ScheduledFlight): FlightState {
    const state = states.get(key) ?? {
      economyPrice: flight.basePrice,
      seatsLeft: flight.seats,
      version: 0,
    };
    states.set(key, state);
    return state;
  }

  function update(key: string, state: FlightState) {
    states.set(key, state);
    const watch = watched.get(key);
    if (watch) announce(channels, watch, state);
  }

  const offerFor = (flight: ScheduledFlight, query: SearchQuery): Offer =>
    offerOf(flight, stateOf(flightKeyOf(flight, query), flight), query);

  return {
    offerFor,
    /** The offer as it stands now, found by its id alone. */
    findOffer(offerId: string, currency: Currency): Offer | undefined {
      const found = flightOfOffer(offerId, currency);
      return found && offerFor(found.flight, found.query);
    },
    /** Sets aside the offer's seats for its adults (`count` 1), or gives them back (`count` -1). */
    takeSeats(offerId: string, count: 1 | -1) {
      const found = flightOfOffer(offerId, 'CAD');
      if (!found) return;
      const key = flightKeyOf(found.flight, found.query);
      update(key, withSeatsTaken(stateOf(key, found.flight), count * found.query.adults));
    },
    /** Keeps the flight changing, and sends its changes on the search's and the offer's channels. */
    watch(flight: ScheduledFlight, query: SearchQuery, searchId: string) {
      addWatch(watched, { flight, query, searchId });
    },
    /** Keeps a saved offer's flight changing, and sends its changes on the offer's channels. */
    watchOffer(offerId: string) {
      const found = flightOfOffer(offerId, 'CAD');
      if (found) addWatch(watched, found);
    },
    /** Changes 1–3 watched flights that still have seats, and sends each change. */
    changeSome() {
      const open = [...watched.values()].filter(
        (watch) => stateOf(watch.key, watch.flight).seatsLeft > 0,
      );
      for (const watch of pickChanged(open)) {
        update(watch.key, change(stateOf(watch.key, watch.flight), watch.flight.basePrice));
      }
    },
  };
}
