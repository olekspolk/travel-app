// Toronto to Vancouver on 2027-01-15, 1 adult, economy, CAD, as the mock API serves it
// (docs/specs/mock-api.md, Examples). Tests change a copy with `offerOf(...)`.

import type { Offer, Search, Segment } from '@contrail/contract';

const toronto = 'America/Toronto';
const calgary = 'America/Edmonton';
const vancouver = 'America/Vancouver';

function segment(
  flightNumber: string,
  [from, departs, fromZone]: [string, string, string],
  [to, arrives, toZone]: [string, string, string],
): Segment {
  return {
    flightNumber,
    from,
    to,
    departure: { at: `2027-01-15T${departs}`, timeZone: fromZone },
    arrival: { at: `2027-01-15T${arrives}`, timeZone: toZone },
    aircraft: 'Boeing 737-800',
  };
}

function offer(
  airline: Offer['airline'],
  segments: Segment[],
  { duration, basic, seats }: { duration: number; basic: number; seats: number },
): Offer {
  const number = segments[0]?.flightNumber.replace(' ', '') ?? '';
  const cad = (amount: number) => ({ amount, currency: 'CAD' as const });
  return {
    id: `YYZ-YVR.2027-01-15.${number}.1.economy`,
    airline,
    segments,
    stops: segments.length - 1,
    durationMinutes: duration,
    fares: [
      { id: 'basic', price: cad(basic) },
      { id: 'standard', price: cad(basic + 6600) },
      { id: 'flex', price: cad(basic + 20000) },
    ],
    price: cad(basic),
    seatsLeft: seats,
    status: 'available',
    version: 0,
  };
}

export const f8641 = offer(
  { code: 'F8', name: 'Flair Airlines' },
  [
    segment('F8 641', ['YYZ', '06:00:00-05:00', toronto], ['YYC', '08:35:00-07:00', calgary]),
    segment('F8 643', ['YYC', '10:00:00-07:00', calgary], ['YVR', '11:10:00-08:00', vancouver]),
  ],
  { duration: 490, basic: 21900, seats: 6 },
);

export const pd2391 = offer(
  { code: 'PD', name: 'Porter Airlines' },
  [segment('PD 2391', ['YYZ', '07:15:00-05:00', toronto], ['YVR', '09:30:00-08:00', vancouver])],
  { duration: 315, basic: 41800, seats: 12 },
);

export const ac115 = offer(
  { code: 'AC', name: 'Air Canada' },
  [segment('AC 115', ['YYZ', '08:00:00-05:00', toronto], ['YVR', '10:25:00-08:00', vancouver])],
  { duration: 325, basic: 38900, seats: 4 },
);

const ws701 = offer(
  { code: 'WS', name: 'WestJet' },
  [segment('WS 701', ['YYZ', '10:30:00-05:00', toronto], ['YVR', '12:55:00-08:00', vancouver])],
  { duration: 325, basic: 34200, seats: 15 },
);

/** The search as `GET /api/offers` answers it: offers by departure time. */
export const torontoToVancouver: Search = {
  searchId: 'YYZ-YVR.2027-01-15.1.economy.CAD',
  offers: [f8641, pd2391, ac115, ws701],
};

/** The link that opens these offers. */
export const torontoToVancouverLink =
  '/search/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy';
