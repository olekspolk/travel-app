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
} from '@contrail/contract';

import { api, streamUpdates } from '@/store';

/** A search as the app keeps it: its offers as they stand, and each one's price at first load. */
type LiveSearch = {
  offers: Offer[];
  /** By offer id: the price each offer had when the search first loaded it (GLOSSARY.md: Price change). */
  firstPrices: Record<string, Price>;
};

/** The newer of two copies of an offer: an older copy never replaces a newer one. */
function newer(shown: Offer | undefined, arrived: Offer): Offer {
  return shown && shown.version > arrived.version ? shown : arrived;
}

/** Puts a change the market sent in place of its offer, unless the offer shown is newer. */
function applyOfferChange(search: LiveSearch, data: unknown) {
  const parsed = OfferSchema.safeParse(data);
  if (!parsed.success) return;
  const changed = parsed.data;
  const index = search.offers.findIndex((offer) => offer.id === changed.id);
  const shown = search.offers[index];
  if (shown) search.offers[index] = newer(shown, changed);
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
      // A search the traveller leaves stops listening for its changes right away.
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown): LiveSearch => {
        const parsed = SearchSchema.safeParse(response);
        if (!parsed.success) {
          throw new Error('The search answer breaks the contract.', { cause: parsed.error });
        }
        const { offers } = parsed.data;
        return {
          offers,
          firstPrices: Object.fromEntries(offers.map((offer) => [offer.id, offer.price])),
        };
      },
      // A search loaded again keeps the prices of its first load, so price changes still count from
      // them, and the offers the market changed since it answered.
      merge: (shown, loaded) => {
        const shownById = new Map(shown.offers.map((offer) => [offer.id, offer]));
        shown.offers = loaded.offers.map((offer) => newer(shownById.get(offer.id), offer));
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
