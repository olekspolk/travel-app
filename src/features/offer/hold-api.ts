import {
  ApiErrorSchema,
  channelOf,
  HoldSchema,
  type Hold,
  type HoldRequest,
  type Price,
} from '@contrail/contract';

import { api, streamUpdates } from '@/store';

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

/** A hold looked up by its id: one the API doesn't know is an answer, not a failure. */
type HoldLookup = { kind: 'found'; hold: TimedHold } | { kind: 'not-found' };

const HoldsSchema = HoldSchema.array();

function timed(hold: Hold): TimedHold {
  const timeLeft = Date.parse(hold.expiresAt) - Date.parse(hold.serverTime);
  return { ...hold, endsAt: Date.now() + timeLeft };
}

function holdOf(response: unknown): Hold {
  const parsed = HoldSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The hold answer breaks the contract.', { cause: parsed.error });
  }
  return parsed.data;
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

const NOT_FOUND = 404;
const REFUSED = [NOT_FOUND, 409];

/** A mutation's data; undefined if it failed, which the screen shows from the mutation's own state. */
const dataOf = <Data>(fulfilled: Promise<{ data: Data }>): Promise<Data | undefined> =>
  fulfilled.then(
    ({ data }) => data,
    () => undefined,
  );

const holdQueries = api.injectEndpoints({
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
    /** `GET /api/holds/:holdId`, kept live until the hold ends. */
    hold: build.query<HoldLookup, string>({
      query: (holdId) => ({
        url: `api/holds/${encodeURIComponent(holdId)}`,
        validateStatus: ({ ok, status }) => ok || status === NOT_FOUND,
      }),
      transformResponse: (response: unknown, meta): HoldLookup => {
        if (meta?.response?.status === NOT_FOUND) return { kind: 'not-found' };
        return { kind: 'found', hold: timed(holdOf(response)) };
      },
      onCacheEntryAdded: (holdId, lifecycle) =>
        streamUpdates(lifecycle, {
          channel: channelOf.hold(holdId),
          apply: (shown, data) => {
            const sent = HoldSchema.safeParse(data);
            // A hold that ended stays ended: an active copy can only be an older one.
            if (shown.kind === 'not-found' || !sent.success || sent.data.status === 'active')
              return;
            shown.hold.status = sent.data.status;
          },
        }),
    }),
  }),
});

const holdApi = holdQueries.enhanceEndpoints({ addTagTypes: ['Offer'] }).injectEndpoints({
  endpoints: (build) => ({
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
        return { kind: 'held', hold: timed(holdOf(response)) };
      },
      // The seats changed with a hold; the price or the seats did before a refusal.
      invalidatesTags: (result, _error, { offerId }) =>
        result ? [{ type: 'Offer', id: offerId }] : [],
      async onQueryStarted({ offerId }, { dispatch, queryFulfilled }) {
        const result = await dataOf(queryFulfilled);
        if (result?.kind !== 'held') return;
        dispatch(
          holdQueries.util.upsertQueryEntries([
            { endpointName: 'activeHolds', arg: offerId, value: [result.hold] },
          ]),
        );
      },
    }),
    /** `DELETE /api/holds/:holdId`. One the API doesn't know is gone already. */
    releaseHold: build.mutation<null, { holdId: string; offerId: string }>({
      query: ({ holdId }) => ({
        url: `api/holds/${encodeURIComponent(holdId)}`,
        method: 'DELETE',
        validateStatus: ({ ok, status }) => ok || status === NOT_FOUND,
      }),
      transformResponse: () => null,
      // Its seats went back.
      invalidatesTags: (result, _error, { offerId }) =>
        result === undefined ? [] : [{ type: 'Offer', id: offerId }],
      async onQueryStarted({ holdId }, { dispatch, queryFulfilled }) {
        if ((await dataOf(queryFulfilled)) === undefined) return;
        dispatch(
          holdQueries.util.updateQueryData('hold', holdId, (shown) => {
            if (shown.kind === 'found') shown.hold.status = 'released';
          }),
        );
      },
    }),
  }),
});

export const { useActiveHoldsQuery, useHoldQuery, usePlaceHoldMutation, useReleaseHoldMutation } =
  holdApi;
