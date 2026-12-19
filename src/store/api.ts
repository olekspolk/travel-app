import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import { config } from '@/config';

/**
 * The app's one RTK Query API. Features add their endpoints with
 * `api.injectEndpoints()` and their tag types with `api.enhanceEndpoints()`,
 * each in its own folder.
 */
export const api = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: config.apiUrl }),
  endpoints: () => ({}),
});
