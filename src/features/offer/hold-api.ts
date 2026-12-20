import {
  ApiErrorSchema,
  HoldSchema,
  type Hold,
  type HoldRequest,
  type Price,
} from '@contrail/contract';

import { api } from '@/store';

/** A hold with its end on this device's clock, however wrong that clock is. */
export type TimedHold = Hold & {
  /** Milliseconds since the epoch, as `Date.now()` tells them here. */
  endsAt: number;
};

/** What asking for a hold comes to: the hold, or why the API refused it. */
type HoldResult =
  | { kind: 'held'; hold: TimedHold }
  | { kind: 'price-changed'; price: Price }
  | { kind: 'sold-out' }
  | { kind: 'not-found' };

const HoldsSchema = HoldSchema.array();

function timed(hold: Hold): TimedHold {
  const timeLeft = Date.parse(hold.expiresAt) - Date.parse(hold.serverTime);
  return { ...hold, endsAt: Date.now() + timeLeft };
}

/** A refusal the traveller can act on; any other error is a failure. */
function refusalOf(response: unknown): HoldResult {
  const { data: refusal } = ApiErrorSchema.safeParse(response);
  if (refusal?.error === 'price-changed') return { kind: 'price-changed', price: refusal.price };
  if (refusal?.error === 'sold-out' || refusal?.error === 'not-found') {
    return { kind: refusal.error };
  }
  throw new Error('The refusal of a hold breaks the contract.');
}

const REFUSED = [404, 409];

const holdApi = api.enhanceEndpoints({ addTagTypes: ['Offer'] }).injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/holds?offerId=`: the offer's active holds, newest first. */
    activeHolds: build.query<TimedHold[], string>({
      query: (offerId) => ({ url: 'api/holds', params: { offerId } }),
      // A traveller who comes back to the offer sees what is held then.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown) => {
        const parsed = HoldsSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The holds answer breaks the contract.', { cause: parsed.error });
        }
        return parsed.data.map(timed);
      },
    }),
    /** `POST /api/holds`. The same `key` never makes a second hold. */
    placeHold: build.mutation<HoldResult, HoldRequest & { key: string }>({
      query: ({ key, ...body }) => ({
        url: 'api/holds',
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body,
        validateStatus: ({ ok, status }) => ok || REFUSED.includes(status),
      }),
      transformResponse: (response: unknown, meta): HoldResult => {
        if (!meta?.response?.ok) return refusalOf(response);
        const parsed = HoldSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The hold answer breaks the contract.', { cause: parsed.error });
        }
        return { kind: 'held', hold: timed(parsed.data) };
      },
      // The seats changed with a hold; the price or the seats did before a refusal.
      invalidatesTags: (result, _error, { offerId }) =>
        result ? [{ type: 'Offer', id: offerId }] : [],
      async onQueryStarted({ offerId }, { dispatch, queryFulfilled }) {
        const result = await queryFulfilled.then(
          ({ data }) => data,
          () => undefined, // The screen shows the failure from the mutation's own state.
        );
        if (result?.kind !== 'held') return;
        dispatch(
          holdApi.util.upsertQueryEntries([
            { endpointName: 'activeHolds', arg: offerId, value: [result.hold] },
          ]),
        );
      },
    }),
  }),
});

export const { useActiveHoldsQuery, usePlaceHoldMutation } = holdApi;
