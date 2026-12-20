import type { Fare, FareId, Offer } from '@contrail/contract';

/** The offer's fare with that id; the contract gives every offer all three. */
export function fareOf(offer: Offer, fareId: FareId): Fare {
  const fare = offer.fares.find((each) => each.id === fareId);
  if (!fare) throw new Error(`The offer has no ${fareId} fare.`);
  return fare;
}
