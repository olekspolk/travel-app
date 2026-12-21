// AC 115 opened on its own, as the mock API answers it (docs/specs/offer.md, Examples).

import { userEvent, within } from '@testing-library/react-native';
import type { Hold, Offer } from '@travel-app/contract';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { Alert } from 'react-native';

import { config } from '@/config';
import { ac115 } from '@/test/offers';
import { server } from '@/test/server';

/** The link that opens an offer's screen. */
export const linkTo = (offer: Offer) => `/search/offers/${offer.id}` as const;

/** Opens an offer's screen from its link, and waits for the offer. */
export async function open(offer: Offer = ac115) {
  await renderRouter('./src/app', { initialUrl: linkTo(offer) });
  await screen.findByText('AC 115');
}

export const press = (name: string) => userEvent.press(screen.getByRole('button', { name }));
export const pressHold = () => press('Hold for 20 min');

/** The bar at the bottom of the offer's screen. */
export const holdBar = () => within(screen.getByTestId('hold-bar'));

/** Answers `GET /api/offers/:offerId` with what `answer` returns, for an offer nobody holds or saved. */
export function answerOffer(answer: (currency: string | null) => Response | Promise<Response>) {
  const asked: { offerId: unknown; currency: string | null }[] = [];
  server.use(
    http.get(`${config.apiUrl}/api/holds`, () => HttpResponse.json([])),
    http.get(`${config.apiUrl}/api/saved`, () => HttpResponse.json([])),
    http.get(`${config.apiUrl}/api/offers/:offerId`, ({ request, params }) => {
      const currency = new URL(request.url).searchParams.get('currency');
      asked.push({ offerId: params.offerId, currency });
      return answer(currency);
    }),
  );
  return asked;
}

/** Answers the offer's screen with `offer`, by default AC 115. */
export const serveOffer = (offer: Offer = ac115) => answerOffer(() => HttpResponse.json(offer));

const MINUTE = 60_000;

/**
 * Lets time pass at once, as for an app iOS kept in the background: its timers stop there while
 * the clock runs on, so the screen catches up with its next tick.
 */
export async function passInBackground(minutes: number) {
  jest.setSystemTime(Date.now() + minutes * MINUTE);
  await act(() => jest.advanceTimersByTimeAsync(1_000));
}

/** AC 115 Standard, just held for 20 minutes. */
export function holdOfAc115(changes: Partial<Hold> = {}): Hold {
  const now = Date.now();
  return {
    id: 'h1',
    offerId: ac115.id,
    fareId: 'standard',
    price: { amount: 45500, currency: 'CAD' },
    status: 'active',
    expiresAt: new Date(now + 20 * MINUTE).toISOString(),
    serverTime: new Date(now).toISOString(),
    ...changes,
  };
}

/** Answers with holds the mock API already has, newest first: AC 115's active ones, and by id. */
export function serveHold(...holds: Hold[]) {
  server.use(
    http.get(`${config.apiUrl}/api/holds`, () => HttpResponse.json(holds)),
    ...holds.map((hold) =>
      http.get(`${config.apiUrl}/api/holds/${hold.id}`, () => HttpResponse.json(hold)),
    ),
  );
}

/** Answers each `POST /api/holds` with what `answer` returns. Returns the requests, as they arrive. */
export function answerHolding(answer: () => Response | Promise<Response>) {
  const asked: { key: string | null; body: unknown }[] = [];
  server.use(
    http.post(`${config.apiUrl}/api/holds`, async ({ request }) => {
      asked.push({ key: request.headers.get('Idempotency-Key'), body: await request.json() });
      return answer();
    }),
  );
  return asked;
}

/** Makes the hold the traveller asks for. */
export const makeHold = (hold: Hold = holdOfAc115()) =>
  answerHolding(() => {
    serveHold(hold);
    return HttpResponse.json(hold, { status: 201 });
  });

/** Answers `DELETE /api/holds/h1`. Returns how many times it was asked. */
export function answerRelease(answer: () => Response | Promise<Response>) {
  const asked: unknown[] = [];
  server.use(
    http.delete(`${config.apiUrl}/api/holds/:holdId`, ({ params }) => {
      asked.push(params.holdId);
      return answer();
    }),
  );
  return asked;
}

/** Answers the system's question with the button that has this text. */
export async function answerAlert(text: string) {
  const [, , buttons = []] = jest.mocked(Alert.alert).mock.lastCall ?? [];
  await act(() => {
    buttons.find((button) => button.text === text)?.onPress?.();
  });
}
