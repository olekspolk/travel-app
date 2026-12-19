import {
  AirportSchema,
  channelOf,
  OfferSchema,
  SearchSchema,
  type Airport,
  type Offer,
  type Price,
  type SearchQuery,
} from '@contrail/contract';

import { api, streamUpdates } from '@/store';

/** A search as the app keeps it: its offers as they stand, and each one's price at first load. */
type LiveSearch = {
  searchId: string;
  offers: Offer[];
  /** By offer id: the price each offer had when the search first loaded it (GLOSSARY.md: Price change). */
  firstPrices: Record<string, Price>;
};

/** Puts a change the market sent in place of its offer, unless the offer shown is as new or newer. */
function applyOfferChange(search: LiveSearch, data: unknown) {
  const parsed = OfferSchema.safeParse(data);
  if (!parsed.success) return;
  const changed = parsed.data;
  const index = search.offers.findIndex((offer) => offer.id === changed.id);
  const shown = search.offers[index];
  if (shown && changed.version > shown.version) search.offers[index] = changed;
}

const AirportsSchema = AirportSchema.array();

const searchApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/airports?q=`: the airports whose code, city or name starts with `q`. */
    airports: build.query<Airport[], string>({
      query: (q) => ({ url: 'api/airports', params: { q } }),
      transformResponse: (response: unknown) => {
        const parsed = AirportsSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The airports answer breaks the contract.', { cause: parsed.error });
        }
        return parsed.data;
      },
    }),
    /** `GET /api/offers`: the offers of a search (docs/specs/mock-api.md, rules 3–10), kept live. */
    search: build.query<LiveSearch, SearchQuery>({
      query: (search) => ({ url: 'api/offers', params: search }),
      transformResponse: (response: unknown): LiveSearch => {
        const parsed = SearchSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The search answer breaks the contract.', { cause: parsed.error });
        }
        const { searchId, offers } = parsed.data;
        return {
          searchId,
          offers,
          firstPrices: Object.fromEntries(offers.map((offer) => [offer.id, offer.price])),
        };
      },
      // A search loaded again keeps the prices of its first load, so price changes still count from them.
      merge: (shown, loaded) => {
        shown.searchId = loaded.searchId;
        shown.offers = loaded.offers;
        shown.firstPrices = { ...loaded.firstPrices, ...shown.firstPrices };
      },
      onCacheEntryAdded: (_search, lifecycle) =>
        streamUpdates(lifecycle, {
          channel: (search) => channelOf.search(search.searchId),
          apply: applyOfferChange,
        }),
    }),
  }),
});

export const { useAirportsQuery, useSearchQuery } = searchApi;
