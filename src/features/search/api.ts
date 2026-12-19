import { SearchSchema, type Search, type SearchQuery } from '@contrail/contract';

import { api } from '@/store';

const searchApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/offers`: the offers of a search (docs/specs/mock-api.md, rules 3–10). */
    search: build.query<Search, SearchQuery>({
      query: (search) => ({ url: 'api/offers', params: search }),
      transformResponse: (response: unknown) => {
        const parsed = SearchSchema.safeParse(response);
        if (!parsed.success)
          throw new Error('The search answer breaks the contract.', { cause: parsed.error });
        return parsed.data;
      },
    }),
  }),
});

export const { useSearchQuery } = searchApi;
