import { OfferSchema, type Currency, type Offer } from '@contrail/contract';

import { api } from '@/store';

/** An offer looked up by its id: one the API doesn't know is an answer, not a failure. */
type OfferLookup = { kind: 'found'; offer: Offer } | { kind: 'not-found' };

const NOT_FOUND = 404;

const offerApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/offers/:offerId` (docs/specs/mock-api.md, rule 8). */
    offer: build.query<OfferLookup, { offerId: string; currency: Currency }>({
      query: ({ offerId, currency }) => ({
        url: `api/offers/${encodeURIComponent(offerId)}`,
        params: { currency },
        validateStatus: ({ ok, status }) => ok || status === NOT_FOUND,
      }),
      // An offer opened again starts from the price it has then.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown, meta): OfferLookup => {
        if (meta?.response?.status === NOT_FOUND) return { kind: 'not-found' };
        const parsed = OfferSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The offer answer breaks the contract.', { cause: parsed.error });
        }
        return { kind: 'found', offer: parsed.data };
      },
    }),
  }),
});

export const { useOfferQuery } = offerApi;
