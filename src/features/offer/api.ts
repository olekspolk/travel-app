import {
  channelOf,
  OfferSchema,
  type Currency,
  type Fare,
  type HoldRequest,
  type Offer,
  type Price,
} from '@travel-app/contract';

import { contractAnswer, newerOffer } from '@/shared';
import { api, streamUpdates } from '@/store';

import { NOT_FOUND, okOrNotFound } from './not-found';
import { fareOf } from './offer-fares';

/** An offer looked up by its id: one the API doesn't know is an answer, not a failure. */
type OfferLookup =
  | {
      kind: 'found';
      offer: Offer;
      /** The fares as the screen first loaded them, to tell how far each price moved since. */
      firstFares: Fare[];
    }
  | { kind: 'not-found' };

const offerApi = api.enhanceEndpoints({ addTagTypes: ['Offer'] }).injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/offers/:offerId` (docs/specs/mock-api.md, rule 11), kept live. */
    offer: build.query<OfferLookup, { offerId: string; currency: Currency }>({
      query: ({ offerId, currency }) => ({
        url: `api/offers/${encodeURIComponent(offerId)}`,
        params: { currency },
        validateStatus: okOrNotFound,
      }),
      providesTags: (_result, _error, { offerId }) => [{ type: 'Offer', id: offerId }],
      // An offer opened again starts from the price it has then.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown, meta): OfferLookup => {
        if (meta?.response?.status === NOT_FOUND) return { kind: 'not-found' };
        const offer = contractAnswer(OfferSchema, response);
        return { kind: 'found', offer, firstFares: offer.fares };
      },
      merge: (shown, loaded) => {
        if (shown.kind === 'not-found' || loaded.kind === 'not-found') return loaded;
        shown.offer = newerOffer(shown.offer, loaded.offer);
        return undefined;
      },
      onCacheEntryAdded: ({ offerId, currency }, lifecycle) =>
        streamUpdates(lifecycle, {
          channel: channelOf.offer(offerId, currency),
          apply: (shown, data) => {
            const changed = OfferSchema.safeParse(data);
            if (shown.kind === 'not-found' || !changed.success) return;
            shown.offer = newerOffer(shown.offer, changed.data);
          },
        }),
    }),
  }),
});

/** Shows the price a hold was refused for at once, unless the market has already sent another. */
export const showRefusedPrice = ({ offerId, fareId, expectedPrice }: HoldRequest, price: Price) =>
  offerApi.util.updateQueryData('offer', { offerId, currency: price.currency }, (shown) => {
    if (shown.kind === 'not-found') return;
    const fare = fareOf(shown.offer.fares, fareId);
    if (fare.price.amount === expectedPrice.amount) fare.price = price;
  });

export const { useOfferQuery } = offerApi;
