import { SavedFlightSchema, type Currency, type SavedFlight } from '@contrail/contract';

import { contractAnswer } from '@/shared';
import { api } from '@/store';

const SavedFlightsSchema = SavedFlightSchema.array();

const savedApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/saved`: the saved flights, newest first (docs/specs/mock-api.md, rule 22). */
    saved: build.query<SavedFlight[], Currency>({
      query: (currency) => ({ url: 'api/saved', params: { currency } }),
      transformResponse: (response: unknown) => contractAnswer(SavedFlightsSchema, response),
    }),
  }),
});

export const { useSavedQuery } = savedApi;
