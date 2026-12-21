import { SearchQuerySchema, type Currency, type SearchQuery } from '@travel-app/contract';

/** A link's params, as the router reads them. */
export type LinkParams = Record<string, string | string[] | undefined>;

// A search from an airport to itself is as incomplete as one with a value missing (rule 5).
const SearchLinkSchema = SearchQuerySchema.omit({ currency: true }).refine(
  (search) => search.from !== search.to,
);

/** The search a link's params ask for, in the traveller's currency; undefined if a value is missing or malformed. */
export function searchOfLink(params: LinkParams, currency: Currency): SearchQuery | undefined {
  const parsed = SearchLinkSchema.safeParse(params);
  return parsed.success ? { ...parsed.data, currency } : undefined;
}
