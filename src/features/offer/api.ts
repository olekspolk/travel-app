import { channelOf, OfferSchema, type Currency, type Fare, type Offer } from '@contrail/contract';

import { newerOffer } from '@/shared';
import { api, streamUpdates } from '@/store';

/** An offer looked up by its id: one the API doesn't know is an answer, not a failure. */
type OfferLookup =
  | {
      kind: 'found';
      offer: Offer;
      /** The fares as the screen first loaded them, to tell how far each price moved since. */
      firstFares: Fare[];
    }
  | { kind: 'not-found' };

const NOT_FOUND = 404;

const offerApi = api.enhanceEndpoints({ addTagTypes: ['Offer'] }).injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/offers/:offerId` (docs/specs/mock-api.md, rule 8), kept live. */
    offer: build.query<OfferLookup, { offerId: string; currency: Currency }>({
      query: ({ offerId, currency }) => ({
        url: `api/offers/${encodeURIComponent(offerId)}`,
        params: { currency },
        validateStatus: ({ ok, status }) => ok || status === NOT_FOUND,
      }),
      providesTags: (_result, _error, { offerId }) => [{ type: 'Offer', id: offerId }],
      // An offer opened again starts from the price it has then.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown, meta): OfferLookup => {
        if (meta?.response?.status === NOT_FOUND) return { kind: 'not-found' };
        const parsed = OfferSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The offer answer breaks the contract.', { cause: parsed.error });
        }
        return { kind: 'found', offer: parsed.data, firstFares: parsed.data.fares };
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

export const { useOfferQuery } = offerApi;
