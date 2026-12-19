import { z } from 'zod';

import { AirportCodeSchema } from './offer';

/** A place a flight departs from or arrives at, set in its own IANA time zone. */
export const AirportSchema = z.object({
  code: AirportCodeSchema,
  name: z.string(),
  city: z.string(),
  timeZone: z.string(),
});
export type Airport = z.infer<typeof AirportSchema>;
