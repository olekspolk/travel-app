import {
  channelOf,
  CurrencySchema,
  type Currency,
  type Offer,
  type SearchQuery,
} from '@travel-app/contract';

import { offerIdOf, offerOf, searchOfOfferId, type FlightState } from './offers';
import { scheduleOf, type ScheduledFlight } from './schedules';
import { checkSearch } from './search-rules';
import { change, pickChanged } from './market-moves';

/** Who hears about a flight's changes: every search and offer it was seen in, and who saved it. */
type Audience = {
  key: string;
  flight: ScheduledFlight;
  searches: Map<string, SearchQuery>;
  offers: Map<string, SearchQuery>;
  /** The ids in `offers` that are saved. */
  saved: Set<string>;
};

/** Where the flight book sends changes: only to channels someone listens to. */
type Channels = { has(channel: string): boolean; send(channel: string, data: unknown): void };

/** One flight on one date, whatever the adults, cabin and currency. */
const flightKeyOf = (flight: ScheduledFlight, query: SearchQuery) =>
  offerIdOf(flight, { ...query, adults: 1, cabin: 'economy' });

/** Every channel that hears about a flight, with the search that prices it there. */
function channelsOf({
  searches,
  offers,
  saved,
}: Audience): { channel: string; query: SearchQuery }[] {
  const ofSearches = [...searches].map(([searchId, query]) => ({
    channel: channelOf.search(searchId),
    query,
  }));
  const ofOffers = [...offers].flatMap(([offerId, query]) =>
    CurrencySchema.options.flatMap((currency) =>
      [
        channelOf.offer(offerId, currency),
        ...(saved.has(offerId) ? [channelOf.saved(currency)] : []),
      ].map((channel) => ({ channel, query: { ...query, currency } })),
    ),
  );
  return [...ofSearches, ...ofOffers];
}

/** Sends a flight's new state on every channel it was seen in. */
function announce(channels: Channels, audience: Audience, state: FlightState) {
  for (const { channel, query } of channelsOf(audience)) {
    if (channels.has(channel)) channels.send(channel, offerOf(audience.flight, state, query));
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

/** Adds an offer, and the search it came from if any, to its flight's audience; returns that. */
function addAudience(
  audiences: Map<string, Audience>,
  { flight, query, searchId }: { flight: ScheduledFlight; query: SearchQuery; searchId?: string },
) {
  const key = flightKeyOf(flight, query);
  const audience = audiences.get(key) ?? {
    key,
    flight,
    searches: new Map(),
    offers: new Map(),
    saved: new Set(),
  };
  if (searchId !== undefined) audience.searches.set(searchId, query);
  audience.offers.set(offerIdOf(flight, query), query);
  audiences.set(key, audience);
  return audience;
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

/** A channel's offers that changed since the server started, as they stand now. */
function changedOffers(
  channel: string,
  audiences: Map<string, Audience>,
  states: ReturnType<typeof createStates>,
): Offer[] {
  return [...audiences.values()].flatMap((audience) => {
    const state = states.changed(audience.key);
    if (!state) return [];
    return channelsOf(audience)
      .filter((each) => each.channel === channel)
      .map(({ query }) => offerOf(audience.flight, state, query));
  });
}

/** Adds an offer known by its id alone to its flight's audience; returns that. */
function followOffer(audiences: Map<string, Audience>, offerId: string) {
  const found = flightOfOffer(offerId, 'CAD');
  return found && addAudience(audiences, found);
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
      watched.add(addAudience(audiences, { flight, query, searchId }).key);
    },
    /** Keeps a saved offer's flight changing, and sends its changes to who saved it too. */
    watchSaved(offerId: string) {
      const audience = followOffer(audiences, offerId);
      if (!audience) return;
      audience.saved.add(offerId);
      watched.add(audience.key);
    },
    /** Stops sending the offer's changes as a saved one's. */
    unwatchSaved(offerId: string) {
      followOffer(audiences, offerId)?.saved.delete(offerId);
    },
    /** Sends the offer's changes on its channels, without making the market move it. */
    follow(offerId: string) {
      followOffer(audiences, offerId);
    },
    /** The channel's offers that changed since the server started, as they stand now. */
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
