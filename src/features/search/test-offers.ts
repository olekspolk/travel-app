// The search from Toronto to Vancouver as the mock API answers it, and its cards on the screen.

import type { Search } from '@contrail/contract';
import { screen, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { ac115, f8641, pd2391, ws701 } from '@/test/offers';
import { server } from '@/test/server';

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
