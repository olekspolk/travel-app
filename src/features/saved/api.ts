import {
  channelOf,
  OfferSchema,
  SavedFlightSchema,
  type Currency,
  type SavedFlight,
} from '@contrail/contract';

import { contractAnswer, newerOffer } from '@/shared';
import { api, streamUpdates } from '@/store';

const SavedFlightsSchema = SavedFlightSchema.array();

/** Puts a change the market sent in place of its offer, unless the offer shown is newer. */
function applyOfferChange(flights: SavedFlight[], data: unknown) {
  const { data: changed } = OfferSchema.safeParse(data);
  const flight = changed && flights.find(({ offer }) => offer.id === changed.id);
  if (flight) flight.offer = newerOffer(flight.offer, changed);
}

const savedApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/saved`: the saved flights, newest first (docs/specs/mock-api.md, rule 22), kept live. */
    saved: build.query<SavedFlight[], Currency>({
      query: (currency) => ({ url: 'api/saved', params: { currency } }),
      // Nobody follows the prices while no screen shows them.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown) => contractAnswer(SavedFlightsSchema, response),
      // A list loaded again may be older than what the market sent since it was asked for.
      merge: (shown, loaded) => {
        const shownById = new Map(shown.map(({ offer }) => [offer.id, offer]));
        return loaded.map((flight) => ({
          ...flight,
          offer: newerOffer(shownById.get(flight.offer.id), flight.offer),
        }));
      },
      onCacheEntryAdded: (currency, lifecycle) =>
        streamUpdates(lifecycle, { channel: channelOf.saved(currency), apply: applyOfferChange }),
    }),
  }),
});

export const { useSavedQuery } = savedApi;
