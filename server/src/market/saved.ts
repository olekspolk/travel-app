import type { Currency, SavedFlight } from '@travel-app/contract';

import type { FlightBook } from './flight-book';
import { inCurrency } from './pricing';

type Entry = { cad: number; savedAt: string; removed: boolean };

/** Saved flights (docs/specs/mock-api.md, rules 21–23): one demo traveller's, newest first. */
export function createSavedFlights(flights: FlightBook) {
  /** Oldest first. A removed flight keeps its entry, so restoring it finds its price and place. */
  const entries = new Map<string, Entry>();

  function keep(offerId: string, { cad, savedAt }: Omit<Entry, 'removed'>) {
    entries.set(offerId, { cad, savedAt, removed: false });
    flights.watchSaved(offerId);
  }

  return {
    save(offerId: string): 'saved' | 'not-found' {
      const offer = flights.findOffer(offerId, 'CAD');
      if (!offer) return 'not-found';
      if (entries.get(offerId)?.removed === false) return 'saved';
      entries.delete(offerId);
      keep(offerId, { cad: offer.price.amount, savedAt: new Date().toISOString() });
      return 'saved';
    },
    unsave(offerId: string) {
      const entry = entries.get(offerId);
      if (!entry) return;
      entry.removed = true;
      flights.unwatchSaved(offerId);
    },
    restore(offerId: string): 'saved' | 'not-found' {
      const entry = entries.get(offerId);
      if (!entry) return 'not-found';
      keep(offerId, entry);
      return 'saved';
    },
    list(currency: Currency): SavedFlight[] {
      return [...entries].reverse().flatMap(([offerId, { cad, savedAt, removed }]) => {
        const offer = removed ? undefined : flights.findOffer(offerId, currency);
        return offer ? [{ offer, savedPrice: inCurrency(cad, currency), savedAt }] : [];
      });
    },
  };
}
