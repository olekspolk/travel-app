import {
  channelOf,
  SavedFlightSchema,
  type Currency,
  type Offer,
  type SavedFlight,
} from '@contrail/contract';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';

import { contractAnswer, dataOf } from '@/shared';
import { api, streamUpdates } from '@/store';

import {
  applyOfferChange,
  takeLoaded,
  withChange,
  type Change,
  type SavedList,
} from './saved-list';

const SavedFlightsSchema = SavedFlightSchema.array();

/** The hearts and the Saved tab show one list, until the settings let the traveller pick USD. */
export const LIST_CURRENCY = 'CAD';

const savedQueries = api.enhanceEndpoints({ addTagTypes: ['Saved'] }).injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/saved`: the saved flights, newest first (docs/specs/mock-api.md, rule 22), kept live. */
    saved: build.query<SavedList, Currency>({
      query: (currency) => ({ url: 'api/saved', params: { currency } }),
      providesTags: ['Saved'],
      // Nobody follows the prices while no screen shows them.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown): SavedList => ({
        flights: contractAnswer(SavedFlightsSchema, response),
        changes: {},
      }),
      merge: takeLoaded,
      onCacheEntryAdded: (currency, lifecycle) =>
        streamUpdates(lifecycle, { channel: channelOf.saved(currency), apply: applyOfferChange }),
    }),
  }),
});

type State = Parameters<ReturnType<typeof savedQueries.endpoints.saved.select>>[0];
type Dispatch = ThunkDispatch<State, unknown, UnknownAction>;

/** Makes a change the API accepted part of the list. Lists still on their way don't know of it. */
const keepChange =
  (offerId: string, change: Change) => (dispatch: Dispatch, getState: () => State) => {
    const { data: list } = savedQueries.endpoints.saved.select(LIST_CURRENCY)(getState());
    if (!list) return;
    const flights = withChange(list.flights, offerId, change);
    dispatch(
      savedQueries.util.upsertQueryEntries(
        [{ endpointName: 'saved', arg: LIST_CURRENCY, value: { flights, changes: {} } }],
        { ignoreEarlierFetches: true, keepRequestState: true },
      ),
    );
  };

/** Shows a change while its request is on its way, then what the API made of it. */
async function showAtOnce(
  { offerId, change }: { offerId: string; change: Change },
  { dispatch, queryFulfilled }: { dispatch: Dispatch; queryFulfilled: Promise<{ data: null }> },
) {
  const setPending = (pending: Change | undefined) =>
    dispatch(
      savedQueries.util.updateQueryData('saved', LIST_CURRENCY, ({ changes }) => {
        changes[offerId] = pending;
      }),
    );
  // Holds on to the list, and the change in it, even if every screen that shows it is left meanwhile.
  const list = dispatch(savedQueries.endpoints.saved.initiate(LIST_CURRENCY));
  setPending(change);
  const accepted = (await dataOf(queryFulfilled)) !== undefined;
  if (accepted) dispatch(keepChange(offerId, change));
  setPending(undefined);
  dispatch(savedQueries.util.invalidateTags(['Saved']));
  list.unsubscribe();
}

const urlOf = (offerId: string) => `api/saved/${encodeURIComponent(offerId)}`;

const savedApi = savedQueries.injectEndpoints({
  endpoints: (build) => ({
    /** `PUT /api/saved/:offerId`. The API decides the saved price and time; until then, these do. */
    save: build.mutation<null, Offer>({
      query: ({ id }) => ({ url: urlOf(id), method: 'PUT' }),
      transformResponse: () => null,
      onQueryStarted: (offer, lifecycle) => {
        const flight = { offer, savedPrice: offer.price, savedAt: new Date().toISOString() };
        return showAtOnce({ offerId: offer.id, change: { kind: 'saved', flight } }, lifecycle);
      },
    }),
    /** `DELETE /api/saved/:offerId`. */
    remove: build.mutation<null, string>({
      query: (offerId) => ({ url: urlOf(offerId), method: 'DELETE' }),
      transformResponse: () => null,
      onQueryStarted: (offerId, lifecycle) =>
        showAtOnce({ offerId, change: { kind: 'removed' } }, lifecycle),
    }),
    /** `POST /api/saved/:offerId/restore`: puts a removed flight back as it was first saved. */
    restore: build.mutation<null, SavedFlight>({
      query: ({ offer }) => ({ url: `${urlOf(offer.id)}/restore`, method: 'POST' }),
      transformResponse: () => null,
      onQueryStarted: (flight, lifecycle) =>
        showAtOnce({ offerId: flight.offer.id, change: { kind: 'restored', flight } }, lifecycle),
    }),
  }),
});

export const { useSavedQuery, useSaveMutation, useRemoveMutation, useRestoreMutation } = savedApi;
