import {
  channelOf,
  CurrencySchema,
  type Currency,
  type Offer,
  type SearchQuery,
} from '@contrail/contract';

import { offerIdOf, offerOf, searchOfOfferId, type FlightState } from './offers';
import { scheduleOf, type ScheduledFlight } from './schedules';
import { checkSearch } from './search-rules';
import { change, pickChanged } from './market-moves';

/** Who hears about a flight's changes: every search and offer it was seen or listened to in. */
type Audience = {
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
function announce(channels: Channels, { flight, searches, offers }: Audience, state: FlightState) {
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

/** The scheduled flight and the search an offer id names, if that search is one airlines publish. */
function flightOfOffer(offerId: string, currency: Currency) {
  const query = searchOfOfferId(offerId, currency);
  if (!query || checkSearch(query, new Date()).kind !== 'published') return undefined;
  const flight = scheduleOf(query.from, query.to).find(
    (each) => offerIdOf(each, query) === offerId,
  );
  return flight && { query, flight };
}

/** Adds an offer, and the search it came from if any, to its flight's audience; returns the key. */
function addAudience(
  audiences: Map<string, Audience>,
  { flight, query, searchId }: { flight: ScheduledFlight; query: SearchQuery; searchId?: string },
) {
  const key = flightKeyOf(flight, query);
  const audience = audiences.get(key) ?? { key, flight, searches: new Map(), offers: new Map() };
  if (searchId !== undefined) audience.searches.set(searchId, query);
  audience.offers.set(offerIdOf(flight, query), query);
  audiences.set(key, audience);
  return key;
}

function withSeatsTaken(state: FlightState, seats: number): FlightState {
  return { ...state, seatsLeft: state.seatsLeft - seats, version: state.version + 1 };
}

/** Each flight's state: its schedule at `firstVersion` until something changes it. */
function createStates(firstVersion: number) {
  const changed = new Map<string, FlightState>();
  return {
    of: (key: string, flight: ScheduledFlight): FlightState =>
      changed.get(key) ?? {
        economyPrice: flight.basePrice,
        seatsLeft: flight.seats,
        version: firstVersion,
      },
    /** The flight's state, if anything changed it. */
    changed: (key: string) => changed.get(key),
    set: (key: string, state: FlightState) => changed.set(key, state),
  };
}

/** A search channel's offers that changed since the server started, as they stand now. */
function changedOffers(
  channel: string,
  audiences: Map<string, Audience>,
  states: ReturnType<typeof createStates>,
): Offer[] {
  return [...audiences.values()].flatMap(({ key, flight, searches }) => {
    const state = states.changed(key);
    if (!state) return [];
    return [...searches]
      .filter(([searchId]) => channelOf.search(searchId) === channel)
      .map(([, query]) => offerOf(flight, state, query));
  });
}

export type FlightBook = ReturnType<typeof createFlightBook>;

/**
 * The state of every flight seen so far, who hears about it, and which ones the market moves.
 * Every flight starts at `firstVersion`.
 */
export function createFlightBook(channels: Channels, firstVersion: number) {
  const states = createStates(firstVersion);
  const audiences = new Map<string, Audience>();
  /** Flights in a search or saved: the market moves only these. */
  const watched = new Set<string>();

  function update(key: string, state: FlightState) {
    states.set(key, state);
    const audience = audiences.get(key);
    if (audience) announce(channels, audience, state);
  }

  const offerFor = (flight: ScheduledFlight, query: SearchQuery): Offer =>
    offerOf(flight, states.of(flightKeyOf(flight, query), flight), query);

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
      update(key, withSeatsTaken(states.of(key, found.flight), count * found.query.adults));
    },
    /** Keeps the flight changing, and sends its changes on the search's and the offer's channels. */
    watch(flight: ScheduledFlight, query: SearchQuery, searchId: string) {
      watched.add(addAudience(audiences, { flight, query, searchId }));
    },
    /** Keeps a saved offer's flight changing, and sends its changes on the offer's channels. */
    watchOffer(offerId: string) {
      const found = flightOfOffer(offerId, 'CAD');
      if (found) watched.add(addAudience(audiences, found));
    },
    /** Sends the offer's changes on its channels, without making the market move it. */
    follow(offerId: string) {
      const found = flightOfOffer(offerId, 'CAD');
      if (found) addAudience(audiences, found);
    },
    /** A search channel's offers that changed since the server started, as they stand now. */
    changedOn: (channel: string) => changedOffers(channel, audiences, states),
    /** Changes 1–3 watched flights that still have seats, and sends each change. */
    changeSome() {
      const open = [...watched].flatMap((key) => {
        const audience = audiences.get(key);
        return audience && states.of(key, audience.flight).seatsLeft > 0 ? [audience] : [];
      });
      for (const { key, flight } of pickChanged(open)) {
        update(key, change(states.of(key, flight), flight.basePrice));
      }
    },
  };
}
