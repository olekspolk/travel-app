import type { SearchQuery } from '@contrail/contract';

import { airportByCode } from './airports';
import { localDate } from './zoned-time';

/** Airlines publish schedules this many days ahead. */
const PUBLISHED_DAYS = 330;

export type SearchCheck =
  { kind: 'published' } | { kind: 'unpublished' } | { kind: 'invalid'; field: keyof SearchQuery };

function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}

/** Whether a search makes sense and airlines have published its date, judged at the origin airport. */
export function checkSearch(query: SearchQuery, now: Date): SearchCheck {
  const origin = airportByCode(query.from);
  if (!origin) return { kind: 'invalid', field: 'from' };
  if (!airportByCode(query.to) || query.from === query.to) return { kind: 'invalid', field: 'to' };
  const today = localDate(now, origin.timeZone);
  const daysAhead = daysBetween(today, query.date);
  if (daysAhead < 0) return { kind: 'invalid', field: 'date' };
  return daysAhead > PUBLISHED_DAYS ? { kind: 'unpublished' } : { kind: 'published' };
}
