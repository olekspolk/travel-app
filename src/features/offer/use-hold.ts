import type { FareId, Offer } from '@contrail/contract';
import { nanoid } from '@reduxjs/toolkit';
import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';

import { useHoldQuery, usePlaceHoldMutation, type Attempt, type TimedHold } from './hold-api';
import { fareOf } from './offer-fares';
import { useIsRunning } from './use-seconds-left';

/** Where holding a fare stands while none is held (docs/specs/offer.md, rules 10–18). */
export type OpenState =
  | { status: 'idle' | 'price-changed' | 'ended'; place: () => void }
  | { status: 'pending' }
  /** `retry` repeats the request with its key, so a hold made after all isn't made twice. */
  | { status: 'failed'; retry: () => void };

export type HoldState = OpenState | { status: 'held'; hold: TimedHold };

/** That hold, kept live; undefined without one, or once the API forgot it. */
function useLiveHold(hold: TimedHold | undefined): TimedHold | undefined {
  const { currentData: live } = useHoldQuery(hold?.id ?? skipToken, { refetchOnReconnect: true });
  if (!live) return hold;
  return live.kind === 'found' ? live.hold : undefined;
}

/** Asks for holds of an offer's fare, and tells how the last attempt at this fare and price went. */
function usePlacing(offer: Offer, fareId: FareId): OpenState {
  // Shared by every screen of this offer, so leaving and coming back can't ask twice.
  const [placeHold, placing] = usePlaceHoldMutation({ fixedCacheKey: offer.id });
  const { price } = fareOf(offer.fares, fareId);
  const send = (attempt: Attempt) => {
    void placeHold(attempt);
  };
  const place = () => {
    send({ offerId: offer.id, fareId, expectedPrice: price, key: nanoid() });
  };
  if (placing.isLoading) return { status: 'pending' };
  // An answer that breaks the contract: asking again can't get a better one for the same key.
  if (placing.isError) return { status: 'failed', retry: place };
  if (placing.data?.attempt.fareId !== fareId) return { status: 'idle', place };
  const { attempt, outcome } = placing.data;
  if (outcome.kind === 'failed' && attempt.expectedPrice.amount === price.amount) {
    return {
      status: 'failed',
      retry: () => {
        send(attempt);
      },
    };
  }
  const refused = outcome.kind === 'price-changed' && outcome.price.amount === price.amount;
  return { status: refused ? 'price-changed' : 'idle', place };
}

/** The fare of an offer the traveller is on, and its hold: one they can make, or one they have. */
export function useFareHold(
  offer: Offer,
  newestHold: TimedHold | undefined,
): { fareId: FareId; pickFare: (fareId: FareId) => void; state: HoldState } {
  const [picked, setPicked] = useState<FareId>();
  const hold = useLiveHold(newestHold);
  const running = useIsRunning(hold);
  const fareId = picked ?? hold?.fareId ?? 'standard';
  const open = usePlacing(offer, fareId);

  if (hold && running) {
    return { fareId: hold.fareId, pickFare: setPicked, state: { status: 'held', hold } };
  }
  const ended = hold !== undefined && open.status === 'idle';
  return { fareId, pickFare: setPicked, state: ended ? { ...open, status: 'ended' } : open };
}
