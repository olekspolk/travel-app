import { z } from 'zod';

import { FareIdSchema, PriceSchema } from './offer';

/** The body of `POST /api/holds`; the `Idempotency-Key` header goes with it. */
export const HoldRequestSchema = z.object({
  offerId: z.string(),
  fareId: FareIdSchema,
  /** The price the traveller saw; a different current price refuses the hold. */
  expectedPrice: PriceSchema,
});
export type HoldRequest = z.infer<typeof HoldRequestSchema>;

/** A fare's price fixed for 20 minutes, with seats set aside for it. */
export const HoldSchema = z.object({
  id: z.string(),
  offerId: z.string(),
  fareId: FareIdSchema,
  price: PriceSchema,
  status: z.enum(['active', 'expired', 'released']),
  expiresAt: z.iso.datetime({ offset: true }),
  /** The server's clock when it sent the hold, so a client can count down to `expiresAt`. */
  serverTime: z.iso.datetime({ offset: true }),
});
export type Hold = z.infer<typeof HoldSchema>;
