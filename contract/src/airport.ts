import { z } from 'zod';

/** A place a flight departs from or arrives at, set in its own IANA time zone. */
export const AirportSchema = z.object({
  code: z.string().regex(/^[A-Z]{3}$/),
  name: z.string(),
  city: z.string(),
  timeZone: z.string(),
});
export type Airport = z.infer<typeof AirportSchema>;
