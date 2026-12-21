import {
  SearchQuerySchema,
  type Airport,
  type Currency,
  type Offer,
  type SearchQuery,
  type Segment,
} from '@travel-app/contract';

import { airportByCode } from './airports';
import { faresOf } from './pricing';
import type { ScheduledFlight } from './schedules';
import { instantOf, localIso } from './zoned-time';

/** What the market changes about a flight on one date. */
export type FlightState = { economyPrice: number; seatsLeft: number; version: number };

function airportOf(code: string): Airport {
  const airport = airportByCode(code);
  if (!airport) throw new Error(`No airport ${code} in the market.`);
  return airport;
}

function segmentsOf(flight: ScheduledFlight, query: SearchQuery): Segment[] {
  let from = airportOf(query.from);
  let departure = instantOf(query.date, flight.departs, from.timeZone);
  return flight.segments.map((planned) => {
    departure = new Date(departure.getTime() + (planned.layoverMinutes ?? 0) * 60_000);
    const arrival = new Date(departure.getTime() + planned.minutes * 60_000);
    const to = airportOf(planned.to);
    const segment = {
      flightNumber: planned.flightNumber,
      from: from.code,
      fromCity: from.city,
      to: to.code,
      toCity: to.city,
      departure: { at: localIso(departure, from.timeZone), timeZone: from.timeZone },
      arrival: { at: localIso(arrival, to.timeZone), timeZone: to.timeZone },
      aircraft: planned.aircraft,
    };
    from = to;
    departure = arrival;
    return segment;
  });
}

export function offerOf(flight: ScheduledFlight, state: FlightState, query: SearchQuery): Offer {
  const segments = segmentsOf(flight, query);
  const fares = faresOf(state.economyPrice, query);
  const [basic] = fares;
  const first = segments[0];
  const last = segments.at(-1);
  if (!first || !last || !basic) throw new Error('An offer has at least one segment and one fare.');
  return {
    id: offerIdOf(flight, query),
    adults: query.adults,
    cabin: query.cabin,
    airline: flight.airline,
    segments,
    stops: segments.length - 1,
    durationMinutes: (Date.parse(last.arrival.at) - Date.parse(first.departure.at)) / 60_000,
    fares,
    price: basic.price,
    seatsLeft: state.seatsLeft,
    status: state.seatsLeft === 0 ? 'sold-out' : 'available',
    version: state.version,
  };
}

/** "YYZ-YVR.2027-01-15.AC115.1.economy": enough to find the offer again without a search. */
export function offerIdOf(flight: ScheduledFlight, query: SearchQuery): string {
  const number = flight.segments[0]?.flightNumber.replace(' ', '') ?? '';
  return [`${query.from}-${query.to}`, query.date, number, query.adults, query.cabin].join('.');
}

/** The search an offer id names, or undefined for an id the market never made. */
export function searchOfOfferId(id: string, currency: Currency): SearchQuery | undefined {
  const [route = '', date, , adults, cabin] = id.split('.');
  const [from, to] = route.split('-');
  const query = SearchQuerySchema.safeParse({ from, to, date, adults, cabin, currency });
  return query.success ? query.data : undefined;
}
