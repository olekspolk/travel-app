import { z } from 'zod';

import { OfferSchema, PriceSchema } from './offer';

/** An offer the traveller keeps an eye on, with its Basic price when they saved it. */
export const SavedFlightSchema = z.object({
  offer: OfferSchema,
  savedPrice: PriceSchema,
  savedAt: z.iso.datetime({ offset: true }),
});
export type SavedFlight = z.infer<typeof SavedFlightSchema>;
