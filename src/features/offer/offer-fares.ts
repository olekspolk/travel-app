import type { Fare, FareId } from '@travel-app/contract';

/** The fare with that id; the contract gives every offer all three. */
export function fareOf(fares: Fare[], fareId: FareId): Fare {
  const fare = fares.find((each) => each.id === fareId);
  if (!fare) throw new Error(`The offer has no ${fareId} fare.`);
  return fare;
}
