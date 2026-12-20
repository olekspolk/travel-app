import type { Currency, SavedFlight } from '@contrail/contract';

import type { FlightBook } from './flight-book';
import { inCurrency } from './pricing';

type Entry = { cad: number; savedAt: string; removed: boolean };

/** Saved flights (docs/specs/mock-api.md, rules 21–23): one demo traveller's, newest first. */
export function createSavedFlights(flights: FlightBook) {
  /** Oldest first. A removed flight keeps its entry, so restoring it finds its price and place. */
  const entries = new Map<string, Entry>();

  function setRemoved(offerId: string, entry: Entry, removed: boolean) {
    entries.set(offerId, { ...entry, removed });
    if (removed) flights.unwatchSaved(offerId);
    else flights.watchSaved(offerId);
  }

  return {
    save(offerId: string): 'saved' | 'not-found' {
      const offer = flights.findOffer(offerId, 'CAD');
      if (!offer) return 'not-found';
      if (entries.get(offerId)?.removed === false) return 'saved';
      entries.delete(offerId);
      const entry = { cad: offer.price.amount, savedAt: new Date().toISOString(), removed: false };
      setRemoved(offerId, entry, false);
      return 'saved';
    },
    unsave(offerId: string) {
      const entry = entries.get(offerId);
      if (entry) setRemoved(offerId, entry, true);
    },
    restore(offerId: string): 'saved' | 'not-found' {
      const entry = entries.get(offerId);
      if (!entry) return 'not-found';
      setRemoved(offerId, entry, false);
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
