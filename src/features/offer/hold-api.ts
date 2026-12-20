import {
  ApiErrorSchema,
  channelOf,
  HoldSchema,
  type Hold,
  type HoldRequest,
  type Price,
} from '@contrail/contract';
import type {
  FetchArgs,
  FetchBaseQueryError,
  FetchBaseQueryMeta,
  QueryReturnValue,
} from '@reduxjs/toolkit/query';

import { contractAnswer } from '@/shared';
import { api, streamUpdates } from '@/store';

import { showRefusedPrice } from './api';
import { NOT_FOUND, okOrNotFound } from './not-found';

/** A hold with its end on this device's clock, however wrong that clock is. */
export type TimedHold = Hold & {
  /** Milliseconds since the epoch, as `Date.now()` tells them here. */
  endsAt: number;
};

/** One request to hold a fare. The same `key` never makes a second hold. */
export type Attempt = HoldRequest & { key: string };

/** What an attempt came to: the hold, why the API refused it, or no answer that tells. */
type Outcome =
  | { kind: 'held'; hold: TimedHold }
  | { kind: 'price-changed'; price: Price }
  | { kind: 'sold-out' | 'not-found' | 'failed' };

/** A hold looked up by its id: one the API doesn't know is an answer, not a failure. */
type HoldLookup = { kind: 'found'; hold: TimedHold } | { kind: 'not-found' };

const HoldsSchema = HoldSchema.array();

function timed(hold: Hold): TimedHold {
  const timeLeft = Date.parse(hold.expiresAt) - Date.parse(hold.serverTime);
  return { ...hold, endsAt: Date.now() + timeLeft };
}

const REFUSED = [NOT_FOUND, 409];

/** A mutation's data; undefined if it failed, which the screen shows from the mutation's own state. */
const dataOf = <Data>(fulfilled: Promise<{ data: Data }>): Promise<Data | undefined> =>
  fulfilled.then(
    ({ data }) => data,
    () => undefined,
  );

const taggedApi = api.enhanceEndpoints({ addTagTypes: ['Offer', 'ActiveHolds'] });

const holdQueries = taggedApi.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/holds?offerId=`: the offer's active holds, newest first. */
    activeHolds: build.query<TimedHold[], string>({
      query: (offerId) => ({ url: 'api/holds', params: { offerId } }),
      providesTags: (_result, _error, offerId) => [{ type: 'ActiveHolds', id: offerId }],
      // A traveller who comes back to the offer sees what is held then.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown) => contractAnswer(HoldsSchema, response).map(timed),
    }),
    /** `GET /api/holds/:holdId`, kept live until the hold ends. */
    hold: build.query<HoldLookup, string>({
      query: (holdId) => ({
        url: `api/holds/${encodeURIComponent(holdId)}`,
        validateStatus: okOrNotFound,
      }),
      transformResponse: (response: unknown, meta): HoldLookup => {
        if (meta?.response?.status === NOT_FOUND) return { kind: 'not-found' };
        return { kind: 'found', hold: timed(contractAnswer(HoldSchema, response)) };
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

type Answer = QueryReturnValue<unknown, FetchBaseQueryError, FetchBaseQueryMeta>;
type Send = (request: FetchArgs) => Answer | PromiseLike<Answer>;

function refusalOf(response: unknown): Outcome {
  const { data: refusal } = ApiErrorSchema.safeParse(response);
  if (refusal?.error === 'price-changed') return { kind: 'price-changed', price: refusal.price };
  if (refusal?.error === 'sold-out' || refusal?.error === 'not-found') {
    return { kind: refusal.error };
  }
  return { kind: 'failed' };
}

/**
 * Asks for a hold. No answer, or one that breaks the contract, is an outcome too: the hold may have
 * been made all the same, and only the same attempt sent again can tell.
 */
async function sendAttempt({ key, ...body }: Attempt, send: Send): Promise<Outcome> {
  const { data, error, meta } = await send({
    url: 'api/holds',
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body,
    validateStatus: ({ ok, status }) => ok || REFUSED.includes(status),
  });
  if (error) return { kind: 'failed' };
  if (!meta?.response?.ok) return refusalOf(data);
  const { data: hold } = HoldSchema.safeParse(data);
  return hold ? { kind: 'held', hold: timed(hold) } : { kind: 'failed' };
}

/** Shows a hold just made; a list of holds still on its way was asked for before it. */
const showHold = (hold: TimedHold) =>
  holdQueries.util.upsertQueryEntries(
    [
      { endpointName: 'activeHolds', arg: hold.offerId, value: [hold] },
      { endpointName: 'hold', arg: hold.id, value: { kind: 'found', hold } },
    ],
    { ignoreEarlierFetches: true },
  );

const holdApi = holdQueries.injectEndpoints({
  endpoints: (build) => ({
    /** `POST /api/holds`; what the attempt asked for stays with its outcome. */
    placeHold: build.mutation<{ attempt: Attempt; outcome: Outcome }, Attempt>({
      // RTK Query passes the function that sends a request last.
      queryFn: async (attempt, ...[, , send]) => ({
        data: { attempt, outcome: await sendAttempt(attempt, send) },
      }),
      // The seats changed with a hold; the price or the seats did before a refusal.
      invalidatesTags: (_result, _error, { offerId }) => [{ type: 'Offer', id: offerId }],
      async onQueryStarted(attempt, { dispatch, queryFulfilled }) {
        const outcome = (await dataOf(queryFulfilled))?.outcome;
        if (outcome?.kind === 'price-changed') dispatch(showRefusedPrice(attempt, outcome.price));
        if (outcome?.kind === 'held') dispatch(showHold(outcome.hold));
      },
    }),
    /** `DELETE /api/holds/:holdId`. One the API doesn't know is gone already. */
    releaseHold: build.mutation<null, { holdId: string; offerId: string }>({
      query: ({ holdId }) => ({
        url: `api/holds/${encodeURIComponent(holdId)}`,
        method: 'DELETE',
        validateStatus: okOrNotFound,
      }),
      transformResponse: () => null,
      // Its seats went back, and an older hold of the offer may be the newest now.
      invalidatesTags: (_result, error, { offerId: id }) =>
        error
          ? []
          : [
              { type: 'Offer', id },
              { type: 'ActiveHolds', id },
            ],
      async onQueryStarted({ holdId, offerId }, { dispatch, queryFulfilled }) {
        if ((await dataOf(queryFulfilled)) === undefined) return;
        dispatch(
          holdQueries.util.updateQueryData('activeHolds', offerId, (holds) =>
            holds.filter((hold) => hold.id !== holdId),
          ),
        );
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
