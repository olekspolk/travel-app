import {
  AirportSchema,
  channelOf,
  OfferSchema,
  searchIdOf,
  SearchSchema,
  type Airport,
  type Offer,
  type Price,
  type SearchQuery,
} from '@travel-app/contract';

import { contractAnswer, newerOffer, newestOf } from '@/shared';
import { api, streamUpdates } from '@/store';

/** A search as the app keeps it: its offers as they stand, and each one's price at first load. */
type LiveSearch = {
  offers: Offer[];
  /** By offer id: the price each offer had when the search first loaded it (GLOSSARY.md: Price change). */
  firstPrices: Record<string, Price>;
};

/** Puts a change the market sent in place of its offer, unless the offer shown is newer. */
function applyOfferChange(search: LiveSearch, data: unknown) {
  const parsed = OfferSchema.safeParse(data);
  if (!parsed.success) return;
  const changed = parsed.data;
  const index = search.offers.findIndex((offer) => offer.id === changed.id);
  const shown = search.offers[index];
  if (shown) search.offers[index] = newerOffer(shown, changed);
}

const AirportsSchema = AirportSchema.array();

const searchApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** `GET /api/airports?q=`: the airports whose code, city or name starts with `q`; popular ones without it. */
    airports: build.query<Airport[], string>({
      query: (q) => ({ url: 'api/airports', params: { q } }),
      // Airports don't change while the app is open: a list seen before shows at once.
      keepUnusedDataFor: 60 * 60,
      transformResponse: (response: unknown) => contractAnswer(AirportsSchema, response),
    }),
    /** `GET /api/offers`: the offers of a search (docs/specs/mock-api.md, rules 3–10), kept live. */
    search: build.query<LiveSearch, SearchQuery>({
      query: (search) => ({ url: 'api/offers', params: search }),
      // A search the traveller leaves stops listening for its changes right away.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown): LiveSearch => {
        const { offers } = contractAnswer(SearchSchema, response);
        return {
          offers,
          firstPrices: Object.fromEntries(offers.map((offer) => [offer.id, offer.price])),
        };
      },
      // A search loaded again keeps the prices of its first load, so price changes still count from
      // them, and the offers the market changed since it answered.
      merge: (shown, loaded) => {
        shown.offers = loaded.offers.map(newestOf(shown.offers));
        shown.firstPrices = { ...loaded.firstPrices, ...shown.firstPrices };
      },
      onCacheEntryAdded: (search, lifecycle) =>
        streamUpdates(lifecycle, {
          channel: channelOf.search(searchIdOf(search)),
          apply: applyOfferChange,
        }),
    }),
  }),
});

export const { useAirportsQuery, useSearchQuery } = searchApi;
