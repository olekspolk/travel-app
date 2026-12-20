import type { FareId, HoldRequest, Offer } from '@contrail/contract';
import { nanoid } from '@reduxjs/toolkit';
import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';

import {
  useActiveHoldsQuery,
  useHoldQuery,
  usePlaceHoldMutation,
  type TimedHold,
} from './hold-api';
import { fareOf } from './offer-fares';
import { useSecondsLeft } from './use-seconds-left';

/** Where holding an offer's chosen fare stands (docs/specs/offer.md, rules 10–18). */
export type HoldState =
  | { status: 'idle' | 'price-changed' | 'ended'; place: () => void }
  | { status: 'pending' }
  /** `retry` repeats the request with its key, so a hold made after all isn't made twice. */
  | { status: 'failed'; retry: () => void }
  | { status: 'held'; hold: TimedHold; secondsLeft: number };

/** The newest hold of the offer this app knows of, live; undefined once the API forgot it. */
function useNewestHold(offerId: string): TimedHold | undefined {
  const { currentData: holds = [] } = useActiveHoldsQuery(offerId);
  const newest = holds.at(0);
  const { currentData: live } = useHoldQuery(newest?.id ?? skipToken, { refetchOnReconnect: true });
  if (!live) return newest;
  return live.kind === 'found' ? live.hold : undefined;
}

type Attempt = HoldRequest & { key: string };

/** Asks for holds of an offer, and tells how the last time it asked for the same fare went. */
function usePlacing(offer: Offer, fareId: FareId) {
  // Shared by every screen of this offer, so leaving and coming back can't ask twice.
  const [placeHold, placing] = usePlaceHoldMutation({ fixedCacheKey: offer.id });
  const [attempt, setAttempt] = useState<Attempt>();
  const { price } = fareOf(offer.fares, fareId);
  const send = (next: Attempt) => {
    setAttempt(next);
    void placeHold(next);
  };
  const sameFare = attempt?.fareId === fareId;
  const failed = placing.isError && sameFare && attempt.expectedPrice.amount === price.amount;
  const refusedAt = placing.data?.kind === 'price-changed' ? placing.data.price : undefined;
  return {
    pending: placing.isLoading,
    place: () => {
      send({ offerId: offer.id, fareId, expectedPrice: price, key: nanoid() });
    },
    retry: failed
      ? () => {
          send(attempt);
        }
      : undefined,
    priceChanged: sameFare && refusedAt?.amount === price.amount,
  };
}

/** The fare of an offer the traveller is on, and its hold: one they can make, or one they have. */
export function useFareHold(offer: Offer) {
  const [picked, setPicked] = useState<FareId>();
  const hold = useNewestHold(offer.id);
  const secondsLeft = useSecondsLeft(hold?.endsAt);
  const fareId = picked ?? hold?.fareId ?? 'standard';
  const { pending, place, retry, priceChanged } = usePlacing(offer, fareId);

  if (hold?.status === 'active' && secondsLeft > 0) {
    const state: HoldState = { status: 'held', hold, secondsLeft };
    return { fareId: hold.fareId, pickFare: setPicked, state };
  }
  const openState = (): HoldState => {
    if (pending) return { status: 'pending' };
    if (retry) return { status: 'failed', retry };
    if (priceChanged) return { status: 'price-changed', place };
    const ended = hold && hold.status !== 'released';
    return { status: ended ? 'ended' : 'idle', place };
  };
  return { fareId, pickFare: setPicked, state: openState() };
}
