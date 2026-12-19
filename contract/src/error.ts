import { z } from 'zod';

import { PriceSchema, SearchQuerySchema } from './offer';

/** The body of every REST answer that isn't a success. */
export const ApiErrorSchema = z.discriminatedUnion('error', [
  /** 400: the search names an unknown airport, a past date or a value out of range. */
  z.object({ error: z.literal('invalid-search'), field: SearchQuerySchema.keyof() }),
  /** 400: any other request with a missing or malformed part. */
  z.object({ error: z.literal('invalid-request'), field: z.string() }),
  /** 404 */
  z.object({ error: z.literal('not-found') }),
  /** 409: too few seats left to hold the fare. */
  z.object({ error: z.literal('sold-out') }),
  /** 409: the fare's price is no longer the one the traveller saw. */
  z.object({ error: z.literal('price-changed'), price: PriceSchema }),
  /** 422: an idempotency key sent again with another request. */
  z.object({ error: z.literal('idempotency-key-reused') }),
  /** 503: the mock API failing on purpose (`MOCK_ERROR_RATE`). */
  z.object({ error: z.literal('unavailable') }),
]);
export type ApiError = z.infer<typeof ApiErrorSchema>;
