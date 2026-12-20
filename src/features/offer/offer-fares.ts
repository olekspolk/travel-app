import type { Fare, FareId, Offer } from '@contrail/contract';

import { endsOf } from '@/shared';

/** The fare with that id; the contract gives every offer all three. */
export function fareOf(fares: Fare[], fareId: FareId): Fare {
  const fare = fares.find((each) => each.id === fareId);
  if (!fare) throw new Error(`The offer has no ${fareId} fare.`);
  return fare;
}

/** The day an offer departs, on the clock of its first airport: "2027-01-15". */
export const dateOf = (offer: Offer): string =>
  endsOf(offer).first.departure.at.slice(0, 'YYYY-MM-DD'.length);
