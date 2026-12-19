import type { Offer, SearchQuery } from '@contrail/contract';

import { offerIdOf, offerOf, type FlightState } from './offers';
import type { ScheduledFlight } from './schedules';
import { change, pickChanged } from './simulator';

/** A flight someone searched for, with every search and offer it was seen in. */
type Watch = {
  key: string;
  flight: ScheduledFlight;
  searches: Map<string, SearchQuery>;
  offers: Map<string, SearchQuery>;
};

type Send = (channel: string, data: unknown) => void;

/** One flight on one date, whatever the adults, cabin and currency. */
const flightKeyOf = (flight: ScheduledFlight, query: SearchQuery) =>
  offerIdOf(flight, { ...query, adults: 1, cabin: 'economy' });

/** The state of every flight seen so far, and who watches it. */
export function createFlightBook(send: Send) {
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

  function announce({ flight, searches, offers }: Watch, state: FlightState) {
    for (const [searchId, query] of searches) {
      send(`search:${searchId}`, offerOf(flight, state, query));
    }
    for (const [offerId, query] of offers) {
      for (const currency of ['CAD', 'USD'] as const) {
        send(`offer:${offerId}:${currency}`, offerOf(flight, state, { ...query, currency }));
      }
    }
  }

  return {
    offerOf(flight: ScheduledFlight, query: SearchQuery): Offer {
      return offerOf(flight, stateOf(flightKeyOf(flight, query), flight), query);
    },
    /** Keeps the flight changing, and sends its changes on the search's and the offer's channels. */
    watch(flight: ScheduledFlight, query: SearchQuery, searchId: string) {
      const key = flightKeyOf(flight, query);
      const watch = watched.get(key) ?? { key, flight, searches: new Map(), offers: new Map() };
      watch.searches.set(searchId, query);
      watch.offers.set(offerIdOf(flight, query), query);
      watched.set(key, watch);
    },
    /** Changes 1–3 watched flights that still have seats, and sends each change. */
    changeSome() {
      const open = [...watched.values()].filter(
        (watch) => stateOf(watch.key, watch.flight).seatsLeft > 0,
      );
      for (const watch of pickChanged(open)) {
        const state = change(stateOf(watch.key, watch.flight), watch.flight.basePrice);
        states.set(watch.key, state);
        announce(watch, state);
      }
    },
  };
}
