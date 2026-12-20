// AC 115 opened on its own, as the mock API answers it (docs/specs/offer.md, Examples).

import type { Offer } from '@contrail/contract';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { ac115 } from '@/test/offers';
import { server } from '@/test/server';

/** The link that opens an offer's screen. */
export const linkTo = (offer: Offer) => `/search/offers/${offer.id}`;

/** Answers `GET /api/offers/:offerId` with an offer, or with what `answer` returns. */
export function answerOffer(answer: () => Response | Promise<Response>) {
  const asked: { offerId: unknown; currency: string | null }[] = [];
  server.use(
    http.get(`${config.apiUrl}/api/offers/:offerId`, ({ request, params }) => {
      asked.push({
        offerId: params.offerId,
        currency: new URL(request.url).searchParams.get('currency'),
      });
      return answer();
    }),
  );
  return asked;
}

/** Answers the offer's screen with `offer`, by default AC 115. */
export const serveOffer = (offer: Offer = ac115) => answerOffer(() => HttpResponse.json(offer));
