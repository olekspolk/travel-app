// Saved flights as the mock API answers them (docs/specs/saved.md, Examples).

import { screen, waitFor, within } from '@testing-library/react-native';
import type { Offer, SavedFlight } from '@travel-app/contract';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { server } from '@/test/server';

/** An offer saved at a Basic price, a day before the demo's Sunday unless `savedAt` says else. */
export const savedAt = (
  offer: Offer,
  amount: number,
  time = '2026-12-19T14:12:00.000Z',
): SavedFlight => ({
  offer,
  savedPrice: { amount, currency: offer.price.currency },
  savedAt: time,
});

/** Answers `GET /api/saved` with what `answer` returns. Returns the currencies asked for. */
export function answerSaved(answer: (currency: string | null) => Response | Promise<Response>) {
  const asked: (string | null)[] = [];
  server.use(
    http.get(`${config.apiUrl}/api/saved`, ({ request }) => {
      const currency = new URL(request.url).searchParams.get('currency');
      asked.push(currency);
      return answer(currency);
    }),
  );
  return asked;
}

/** Answers with these saved flights, newest first. */
export const serveSaved = (...flights: SavedFlight[]) =>
  answerSaved(() => HttpResponse.json(flights));

/** The row of a saved offer, to look inside. */
export const row = (offer: Offer) => within(screen.getByTestId(`saved ${offer.id}`));

export const emptyHeart = 'Save AC 115';
export const filledHeart = 'Remove AC 115 from saved';
export const heart = (name: string) => screen.getByRole('button', { name });

/** The heart once the saved flights have loaded: until then it can't be tapped. */
export async function readyHeart(name: string) {
  await waitFor(() => expect(heart(name)).toBeEnabled());
  return heart(name);
}

/** The flight numbers of the rows, top to bottom. */
export const flightNumbersShown = () =>
  screen
    .queryAllByText(/^(F8 641|PD 2391|AC 115|WS 701) · /)
    .map((text) => String(text.props.children).split(' · ')[0]);
