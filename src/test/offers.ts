// Toronto to Vancouver on 2027-01-15, 1 adult, economy, CAD, as the mock API serves it
// (docs/specs/mock-api.md, Examples). Tests spread an offer to change a copy.

import type { Offer, Segment } from '@travel-app/contract';

type Airport = { code: string; city: string; timeZone: string };
const toronto = { code: 'YYZ', city: 'Toronto', timeZone: 'America/Toronto' };
const calgary = { code: 'YYC', city: 'Calgary', timeZone: 'America/Edmonton' };
const vancouver = { code: 'YVR', city: 'Vancouver', timeZone: 'America/Vancouver' };

function segment(
  flightNumber: string,
  [from, departs]: [Airport, string],
  [to, arrives, aircraft = 'Boeing 737-800']: [Airport, string, string?],
): Segment {
  return {
    flightNumber,
    from: from.code,
    fromCity: from.city,
    to: to.code,
    toCity: to.city,
    departure: { at: `2027-01-15T${departs}`, timeZone: from.timeZone },
    arrival: { at: `2027-01-15T${arrives}`, timeZone: to.timeZone },
    aircraft,
  };
}

const cad = (amount: number) => ({ amount, currency: 'CAD' as const });

const pricedFrom = (basic: number): Pick<Offer, 'fares' | 'price'> => ({
  fares: [
    { id: 'basic', price: cad(basic) },
    { id: 'standard', price: cad(basic + 6600) },
    { id: 'flex', price: cad(basic + 20000) },
  ],
  price: cad(basic),
});

function offer(
  airline: Offer['airline'],
  segments: Segment[],
  { duration, basic, seats }: { duration: number; basic: number; seats: number },
): Offer {
  const number = segments[0]?.flightNumber.replace(' ', '') ?? '';
  return {
    id: `YYZ-YVR.2027-01-15.${number}.1.economy`,
    adults: 1,
    cabin: 'economy',
    airline,
    segments,
    stops: segments.length - 1,
    durationMinutes: duration,
    ...pricedFrom(basic),
    seatsLeft: seats,
    status: 'available',
    version: 0,
  };
}

export const f8641 = offer(
  { code: 'F8', name: 'Flair Airlines' },
  [
    segment('F8 641', [toronto, '06:00:00-05:00'], [calgary, '08:35:00-07:00']),
    segment('F8 643', [calgary, '10:00:00-07:00'], [vancouver, '11:10:00-08:00']),
  ],
  { duration: 490, basic: 21900, seats: 6 },
);

export const pd2391 = offer(
  { code: 'PD', name: 'Porter Airlines' },
  [segment('PD 2391', [toronto, '07:15:00-05:00'], [vancouver, '09:30:00-08:00'])],
  { duration: 315, basic: 41800, seats: 12 },
);

export const ac115 = offer(
  { code: 'AC', name: 'Air Canada' },
  [
    segment(
      'AC 115',
      [toronto, '08:00:00-05:00'],
      [vancouver, '10:25:00-08:00', 'Boeing 737 MAX 8'],
    ),
  ],
  { duration: 325, basic: 38900, seats: 4 },
);

/** AC 115 after the market moved its Basic price; Standard and Flex keep their difference to it. */
export const ac115At = (basic: number, version: number): Offer => ({
  ...ac115,
  ...pricedFrom(basic),
  version,
});

export const ws701 = offer(
  { code: 'WS', name: 'WestJet' },
  [segment('WS 701', [toronto, '10:30:00-05:00'], [vancouver, '12:55:00-08:00'])],
  { duration: 325, basic: 34200, seats: 15 },
);

/** AC 115 as the mock API prices it in USD. */
export const ac115InUsd: Offer = {
  ...ac115,
  fares: [
    { id: 'basic', price: { amount: 28397, currency: 'USD' } },
    { id: 'standard', price: { amount: 33215, currency: 'USD' } },
    { id: 'flex', price: { amount: 42997, currency: 'USD' } },
  ],
  price: { amount: 28397, currency: 'USD' },
};
