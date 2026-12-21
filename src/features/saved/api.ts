import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import {
  channelOf,
  SavedFlightSchema,
  type Currency,
  type Offer,
  type SavedFlight,
} from '@travel-app/contract';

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

const savedQueries = api.enhanceEndpoints({ addTagTypes: ['Saved'] }).injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/saved`: the saved flights, newest first (docs/specs/mock-api.md, rule 22), kept live. */
    saved: build.query<SavedList, Currency>({
      query: (currency) => ({ url: 'api/saved', params: { currency } }),
      providesTags: ['Saved'],
      // Prices are followed only while a screen, or a notice of a fall, needs them.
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
  ({ id, price: { currency } }: Offer, change: Change) =>
  (dispatch: Dispatch, getState: () => State) => {
    const { data: list } = savedQueries.endpoints.saved.select(currency)(getState());
    if (!list) return;
    const flights = withChange(list.flights, id, change);
    dispatch(
      savedQueries.util.upsertQueryEntries(
        [{ endpointName: 'saved', arg: currency, value: { flights, changes: {} } }],
        { ignoreEarlierFetches: true, keepRequestState: true },
      ),
    );
  };

/**
 * Shows a change while its request is on its way, then what the API made of it: in the list of the
 * currency the offer is priced in, the one the traveller sees.
 */
async function showAtOnce(
  { offer, change }: { offer: Offer; change: Change },
  { dispatch, queryFulfilled }: { dispatch: Dispatch; queryFulfilled: Promise<{ data: null }> },
) {
  const { currency } = offer.price;
  const setPending = (pending: Change | undefined) =>
    dispatch(
      savedQueries.util.updateQueryData('saved', currency, ({ changes }) => {
        changes[offer.id] = pending;
      }),
    );
  // Holds on to the list, and the change in it, even if every screen that shows it is left meanwhile.
  const list = dispatch(savedQueries.endpoints.saved.initiate(currency));
  setPending(change);
  const accepted = (await dataOf(queryFulfilled)) !== undefined;
  if (accepted) dispatch(keepChange(offer, change));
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
        return showAtOnce({ offer, change: { kind: 'saved', flight } }, lifecycle);
      },
    }),
    /** `DELETE /api/saved/:offerId`. */
    remove: build.mutation<null, Offer>({
      query: ({ id }) => ({ url: urlOf(id), method: 'DELETE' }),
      transformResponse: () => null,
      onQueryStarted: (offer, lifecycle) =>
        showAtOnce({ offer, change: { kind: 'removed' } }, lifecycle),
    }),
    /** `POST /api/saved/:offerId/restore`: puts a removed flight back as it was first saved. */
    restore: build.mutation<null, SavedFlight>({
      query: ({ offer }) => ({ url: `${urlOf(offer.id)}/restore`, method: 'POST' }),
      transformResponse: () => null,
      onQueryStarted: (flight, lifecycle) =>
        showAtOnce({ offer: flight.offer, change: { kind: 'restored', flight } }, lifecycle),
    }),
  }),
});

export const { useSavedQuery, useSaveMutation, useRemoveMutation, useRestoreMutation } = savedApi;
