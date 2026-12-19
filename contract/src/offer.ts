import { z } from 'zod';

/** An airport's three-letter IATA code. */
export const AirportCodeSchema = z.string().regex(/^[A-Z]{3}$/);

export const CurrencySchema = z.enum(['CAD', 'USD']);
export type Currency = z.infer<typeof CurrencySchema>;

/** An amount in minor units of a currency: CAD 389.00 is { amount: 38900, currency: 'CAD' }. */
export const PriceSchema = z.object({
  amount: z.number().int().nonnegative(),
  currency: CurrencySchema,
});
export type Price = z.infer<typeof PriceSchema>;

export const CabinSchema = z.enum(['economy', 'premium-economy', 'business']);
export type Cabin = z.infer<typeof CabinSchema>;

/** A search as the query string of `GET /api/offers` carries it. */
export const SearchQuerySchema = z.object({
  from: AirportCodeSchema,
  to: AirportCodeSchema,
  date: z.iso.date(),
  adults: z.coerce.number().int().min(1).max(9),
  cabin: CabinSchema,
  currency: CurrencySchema,
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

/** A local time at an airport: ISO 8601 with the airport's offset, plus its IANA time zone. */
const LocalTimeSchema = z.object({
  at: z.iso.datetime({ offset: true }),
  timeZone: z.string(),
});

export const SegmentSchema = z.object({
  flightNumber: z.string(),
  from: AirportCodeSchema,
  to: AirportCodeSchema,
  departure: LocalTimeSchema,
  arrival: LocalTimeSchema,
  aircraft: z.string(),
});
export type Segment = z.infer<typeof SegmentSchema>;

export const FareIdSchema = z.enum(['basic', 'standard', 'flex']);
export type FareId = z.infer<typeof FareIdSchema>;

/** One way to buy an offer, priced for all adults of the search. */
export const FareSchema = z.object({
  id: FareIdSchema,
  price: PriceSchema,
});
export type Fare = z.infer<typeof FareSchema>;

export const OfferSchema = z.object({
  id: z.string(),
  airline: z.object({ code: z.string(), name: z.string() }),
  segments: z.array(SegmentSchema).min(1),
  stops: z.number().int().nonnegative(),
  durationMinutes: z.number().int().positive(),
  fares: z.array(FareSchema).length(3),
  /** The Basic fare's price. */
  price: PriceSchema,
  seatsLeft: z.number().int().nonnegative(),
  status: z.enum(['available', 'sold-out']),
  /** Grows by 1 with every change, so a client can ignore an older copy. */
  version: z.number().int().nonnegative(),
});
export type Offer = z.infer<typeof OfferSchema>;

export const SearchSchema = z.object({
  searchId: z.string(),
  offers: z.array(OfferSchema),
});
export type Search = z.infer<typeof SearchSchema>;
