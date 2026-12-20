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

/** The most adults one search can carry. */
export const MAX_ADULTS = 9;

/** Airlines publish schedules this many days ahead. */
export const PUBLISHED_DAYS = 330;

/** A search as the query string of `GET /api/offers` carries it. */
export const SearchQuerySchema = z.object({
  from: AirportCodeSchema,
  to: AirportCodeSchema,
  date: z.iso.date(),
  adults: z.coerce.number().int().min(1).max(MAX_ADULTS),
  cabin: CabinSchema,
  currency: CurrencySchema,
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

/** "YYZ-YVR.2027-01-15.1.economy.CAD": the same for the same search, on both sides. */
export function searchIdOf(query: SearchQuery): string {
  const { from, to, date, adults, cabin, currency } = query;
  return [`${from}-${to}`, date, adults, cabin, currency].join('.');
}

/** A local time at an airport: ISO 8601 with the airport's offset, plus its IANA time zone. */
const LocalTimeSchema = z.object({
  at: z.iso.datetime({ offset: true }),
  timeZone: z.string(),
});

export const SegmentSchema = z.object({
  flightNumber: z.string(),
  from: AirportCodeSchema,
  fromCity: z.string(),
  to: AirportCodeSchema,
  toCity: z.string(),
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
  /** The adults and cabin of the search it answers; its prices are for all these adults. */
  adults: z.number().int().positive(),
  cabin: CabinSchema,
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
