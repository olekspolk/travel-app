import type { FareId, HoldRequest, Offer } from '@contrail/contract';
import { nanoid } from '@reduxjs/toolkit';
import { useState } from 'react';

import { useActiveHoldsQuery, usePlaceHoldMutation, type TimedHold } from './hold-api';
import { fareOf } from './offer-fares';

/** Where holding an offer's chosen fare stands (docs/specs/offer.md, rules 10–18). */
export type HoldState =
  | { status: 'idle' | 'price-changed'; place: () => void }
  | { status: 'pending' }
  /** `retry` repeats the request with its key, so a hold made after all isn't made twice. */
  | { status: 'failed'; retry: () => void }
  | { status: 'held'; hold: TimedHold };

type Attempt = HoldRequest & { key: string };

const isFor = (attempt: Attempt | undefined, { fareId, expectedPrice }: HoldRequest) =>
  attempt?.fareId === fareId && attempt.expectedPrice.amount === expectedPrice.amount;

/** Holds the fare of `offer` with that id, or tells which fare is held already. */
export function useHold(offer: Offer, fareId: FareId): HoldState {
  // Shared by every screen of this offer, so leaving and coming back can't ask twice.
  const [placeHold, placing] = usePlaceHoldMutation({ fixedCacheKey: offer.id });
  const { currentData: holds = [] } = useActiveHoldsQuery(offer.id);
  const [attempt, setAttempt] = useState<Attempt>();

  const { price } = fareOf(offer.fares, fareId);
  const request: HoldRequest = { offerId: offer.id, fareId, expectedPrice: price };
  const send = (next: Attempt) => {
    setAttempt(next);
    void placeHold(next);
  };
  const place = () => {
    send({ ...request, key: nanoid() });
  };

  const hold = holds.at(0);
  if (hold) return { status: 'held', hold };
  if (placing.isLoading) return { status: 'pending' };
  if (placing.isError && attempt && isFor(attempt, request)) {
    return {
      status: 'failed',
      retry: () => {
        send(attempt);
      },
    };
  }
  const refusedAt = placing.data?.kind === 'price-changed' ? placing.data.price : undefined;
  const refused = attempt?.fareId === fareId && refusedAt?.amount === price.amount;
  return { status: refused ? 'price-changed' : 'idle', place };
}
