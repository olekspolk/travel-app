import {
  SearchQuerySchema,
  type Currency,
  type Offer,
  type SearchQuery,
  type Segment,
} from '@contrail/contract';

import { airportByCode } from './airports';
import { faresOf, inCurrency } from './pricing';
import type { ScheduledFlight } from './schedules';
import { instantOf, localIso } from './zoned-time';

/** What the market changes about a flight on one date. */
export type FlightState = { economyPrice: number; seatsLeft: number; version: number };

function timeZoneOf(code: string): string {
  const airport = airportByCode(code);
  if (!airport) throw new Error(`No airport ${code} in the market.`);
  return airport.timeZone;
}

function segmentsOf(flight: ScheduledFlight, query: SearchQuery): Segment[] {
  let from = query.from;
  let departure = instantOf(query.date, flight.departs, timeZoneOf(from));
  return flight.legs.map((leg) => {
    departure = new Date(departure.getTime() + (leg.layoverMinutes ?? 0) * 60_000);
    const arrival = new Date(departure.getTime() + leg.minutes * 60_000);
    const segment = {
      flightNumber: leg.flightNumber,
      from,
      to: leg.to,
      departure: { at: localIso(departure, timeZoneOf(from)), timeZone: timeZoneOf(from) },
      arrival: { at: localIso(arrival, timeZoneOf(leg.to)), timeZone: timeZoneOf(leg.to) },
      aircraft: leg.aircraft,
    };
    from = leg.to;
    departure = arrival;
    return segment;
  });
}

export function offerOf(flight: ScheduledFlight, state: FlightState, query: SearchQuery): Offer {
  const segments = segmentsOf(flight, query);
  const fares = faresOf(state.economyPrice, query).map((fare) => ({
    ...fare,
    price: inCurrency(fare.price.amount, query.currency),
  }));
  const first = segments[0];
  const last = segments.at(-1);
  if (!first || !last) throw new Error('A scheduled flight has at least one leg.');
  return {
    id: offerIdOf(flight, query),
    airline: flight.airline,
    segments,
    stops: segments.length - 1,
    durationMinutes: (Date.parse(last.arrival.at) - Date.parse(first.departure.at)) / 60_000,
    fares,
    price: fares[0]?.price ?? inCurrency(0, query.currency),
    seatsLeft: state.seatsLeft,
    status: state.seatsLeft === 0 ? 'sold-out' : 'available',
    version: state.version,
  };
}

/** "YYZ-YVR.2027-01-15.AC115.1.economy": enough to find the offer again without a search. */
export function offerIdOf(flight: ScheduledFlight, query: SearchQuery): string {
  const number = flight.legs[0]?.flightNumber.replace(' ', '') ?? '';
  return [`${query.from}-${query.to}`, query.date, number, query.adults, query.cabin].join('.');
}

/** The search an offer id names, or undefined for an id the market never made. */
export function searchOfOfferId(id: string, currency: Currency): SearchQuery | undefined {
  const [route = '', date, , adults, cabin] = id.split('.');
  const [from, to] = route.split('-');
  const query = SearchQuerySchema.safeParse({ from, to, date, adults, cabin, currency });
  return query.success ? query.data : undefined;
}

/** "YYZ-YVR.2027-01-15.1.economy.CAD": the same for the same search. */
export function searchIdOf(query: SearchQuery): string {
  const { from, to, date, adults, cabin, currency } = query;
  return [`${from}-${to}`, date, adults, cabin, currency].join('.');
}
