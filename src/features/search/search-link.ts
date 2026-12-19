import { SearchQuerySchema, type SearchQuery } from '@contrail/contract';

const SearchLinkSchema = SearchQuerySchema.omit({ currency: true });

/** The search a link's params ask for, priced in CAD; undefined if a value is missing or malformed. */
export function searchOfLink(
  params: Record<string, string | string[] | undefined>,
): SearchQuery | undefined {
  const parsed = SearchLinkSchema.safeParse(params);
  return parsed.success ? { ...parsed.data, currency: 'CAD' } : undefined;
}
