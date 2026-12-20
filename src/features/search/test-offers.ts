// Toronto to Vancouver on 2027-01-15, 1 adult, economy, CAD, as the mock API serves it
// (docs/specs/mock-api.md, Examples). Tests spread an offer to change a copy.

import type { Offer, Search, Segment } from '@contrail/contract';
import { screen, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { server } from '@/test/server';

type Airport = { code: string; city: string; timeZone: string };
const toronto = { code: 'YYZ', city: 'Toronto', timeZone: 'America/Toronto' };
const calgary = { code: 'YYC', city: 'Calgary', timeZone: 'America/Edmonton' };
const vancouver = { code: 'YVR', city: 'Vancouver', timeZone: 'America/Vancouver' };

function segment(
  flightNumber: string,
  [from, departs]: [Airport, string],
  [to, arrives]: [Airport, string],
): Segment {
  return {
    flightNumber,
    from: from.code,
    fromCity: from.city,
    to: to.code,
    toCity: to.city,
    departure: { at: `2027-01-15T${departs}`, timeZone: from.timeZone },
    arrival: { at: `2027-01-15T${arrives}`, timeZone: to.timeZone },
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
    adults: 1,
    cabin: 'economy',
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
  [segment('AC 115', [toronto, '08:00:00-05:00'], [vancouver, '10:25:00-08:00'])],
  { duration: 325, basic: 38900, seats: 4 },
);

const ws701 = offer(
  { code: 'WS', name: 'WestJet' },
  [segment('WS 701', [toronto, '10:30:00-05:00'], [vancouver, '12:55:00-08:00'])],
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

/**
 * Answers every search with `answer`, by default the Toronto to Vancouver offers. Returns the
 * searches asked, as they arrive.
 */
export function answerSearches(
  answer: () => Response | Promise<Response> = () => HttpResponse.json(torontoToVancouver),
) {
  const searchesSent: Record<string, string>[] = [];
  server.use(
    http.get(`${config.apiUrl}/api/offers`, ({ request }) => {
      searchesSent.push(Object.fromEntries(new URL(request.url).searchParams));
      return answer();
    }),
  );
  return searchesSent;
}

/** The card of the offer with `flightNumber`, to look inside. */
export const card = (flightNumber: string) =>
  within(screen.getByLabelText(new RegExp(`^${flightNumber},`)));

/** The flight numbers of the cards, top to bottom. */
export const flightNumbersShown = () =>
  screen
    .getAllByText(/^(F8 641|PD 2391|AC 115|WS 701)$/)
    .map((text) => String(text.props.children));
