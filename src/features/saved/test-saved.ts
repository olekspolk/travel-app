// Saved flights as the mock API answers them (docs/specs/saved.md, Examples).

import type { Offer, SavedFlight } from '@contrail/contract';
import { screen, within } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { server } from '@/test/server';

/** An offer saved at a Basic price, a day before the demo's Sunday unless `savedAt` says else. */
export const savedAt = (
  offer: Offer,
  amount: number,
  time = '2026-12-19T14:12:00.000Z',
): SavedFlight => ({ offer, savedPrice: { amount, currency: 'CAD' }, savedAt: time });

/** Answers `GET /api/saved` with what `answer` returns. Returns the currencies asked for. */
export function answerSaved(answer: () => Response | Promise<Response>) {
  const asked: (string | null)[] = [];
  server.use(
    http.get(`${config.apiUrl}/api/saved`, ({ request }) => {
      asked.push(new URL(request.url).searchParams.get('currency'));
      return answer();
    }),
  );
  return asked;
}

/** Answers with these saved flights, newest first. */
export const serveSaved = (...flights: SavedFlight[]) =>
  answerSaved(() => HttpResponse.json(flights));

/** The row of a saved offer, to look inside. */
export const row = (offer: Offer) => within(screen.getByTestId(`saved ${offer.id}`));

/** The flight numbers of the rows, top to bottom. */
export const flightNumbersShown = () =>
  screen
    .queryAllByText(/^(F8 641|PD 2391|AC 115|WS 701) · /)
    .map((text) => String(text.props.children).split(' · ')[0]);

/** Answers a search and each offer of it opened on its own, held by nobody. */
function serveOffers(...offers: Offer[]) {
  server.use(
    http.get(`${config.apiUrl}/api/offers`, () =>
      HttpResponse.json({ searchId: 'YYZ-YVR.2027-01-15.1.economy.CAD', offers }),
    ),
    ...offers.map((offer) =>
      http.get(`${config.apiUrl}/api/offers/${offer.id}`, () => HttpResponse.json(offer)),
    ),
    http.get(`${config.apiUrl}/api/holds`, () => HttpResponse.json([])),
  );
}

/** The link that opens the search `serveOffers` answers. */
export const searchLink = '/search/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy';

const unavailable = () => HttpResponse.json({ error: 'unavailable' }, { status: 503 });

/**
 * The mock API's saved flights (docs/specs/mock-api.md, rules 21–23), starting with `flights`.
 * It serves `offers`, saves them at their Basic price and records each change it is asked for.
 */
export function fakeSavedApi({
  flights = [],
  offers,
}: {
  flights?: SavedFlight[];
  offers: Offer[];
}) {
  let saved = flights;
  let down = false;
  let released = Promise.resolve();
  const changes: string[] = [];
  const url = `${config.apiUrl}/api/saved`;

  const change = (method: 'put' | 'delete', apply: (offerId: string) => void) =>
    http[method]<{ offerId: string }>(`${url}/:offerId`, async ({ params: { offerId } }) => {
      changes.push(`${method.toUpperCase()} ${offerId}`);
      const refused = down;
      await released;
      if (refused) return unavailable();
      apply(offerId);
      return new HttpResponse(null, { status: 204 });
    });
  serveOffers(...offers);
  server.use(
    http.get(url, async () => {
      // The answer tells what was saved when it was asked for, however long it takes.
      const answer = down ? unavailable() : HttpResponse.json(saved);
      await released;
      return answer;
    }),
    change('put', (offerId) => {
      const offer = offers.find((each) => each.id === offerId);
      if (offer) saved = [savedAt(offer, offer.price.amount, new Date().toISOString()), ...saved];
    }),
    change('delete', (offerId) => {
      saved = saved.filter((flight) => flight.offer.id !== offerId);
    }),
  );
  return {
    /** Each change asked for, such as "PUT YYZ-YVR.2027-01-15.AC115.1.economy", in order. */
    changes,
    /** Answers with failures, or works again. */
    setDown(isDown: boolean) {
      down = isDown;
    },
    /** Keeps answers back from now on. Returns the function that lets them all go. */
    holdBack() {
      const { promise, resolve } = Promise.withResolvers<void>();
      released = promise;
      return resolve;
    },
  };
}
