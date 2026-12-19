import type { Currency, SavedFlight } from '@contrail/contract';

import type { FlightBook } from './flight-book';
import { inCurrency } from './pricing';

/** Saved flights (docs/specs/mock-api.md, rules 21–23): one demo traveller's, newest first. */
export function createSavedFlights(flights: FlightBook) {
  const saved = new Map<string, { cad: number; savedAt: string }>();

  return {
    save(offerId: string): 'saved' | 'not-found' {
      const offer = flights.findOffer(offerId, 'CAD');
      if (!offer) return 'not-found';
      if (saved.has(offerId)) return 'saved';
      saved.set(offerId, { cad: offer.price.amount, savedAt: new Date().toISOString() });
      flights.watchOffer(offerId);
      return 'saved';
    },
    unsave(offerId: string) {
      saved.delete(offerId);
    },
    list(currency: Currency): SavedFlight[] {
      return [...saved].reverse().flatMap(([offerId, { cad, savedAt }]) => {
        const offer = flights.findOffer(offerId, currency);
        return offer ? [{ offer, savedPrice: inCurrency(cad, currency), savedAt }] : [];
      });
    },
  };
}
