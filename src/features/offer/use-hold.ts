import { nanoid } from '@reduxjs/toolkit';
import { skipToken } from '@reduxjs/toolkit/query';
import type { FareId, HoldRequest, Offer } from '@travel-app/contract';
import { useState } from 'react';

import { useHaptics } from '@/shared';

import { useHoldQuery, usePlaceHoldMutation, type Attempt, type TimedHold } from './hold-api';
import { fareOf } from './offer-fares';
import { useHoldReminder } from './use-hold-reminder';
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

/**
 * Asks for holds of an offer, and tells how the last attempt went. The attempt is shared by every
 * screen of the offer, so leaving while it is pending and coming back can't ask twice. One that was
 * over before this screen opened doesn't count: the screen loaded the offer's holds since.
 */
function useAttempts(offer: Offer) {
  const [placeHold, placing] = usePlaceHoldMutation({ fixedCacheKey: offer.id });
  const haptics = useHaptics();
  const remindOf = useHoldReminder(offer);
  const [overBefore] = useState(placing.isLoading ? undefined : placing.requestId);
  return {
    send: async (attempt: Attempt) => {
      const { data } = await placeHold(attempt);
      const hold = data?.outcome.kind === 'held' ? data.outcome.hold : undefined;
      haptics.answered(hold !== undefined);
      if (hold) await remindOf(hold);
    },
    pending: placing.isLoading,
    last: placing.requestId === overBefore ? undefined : placing.data,
  };
}

/** Where holding a fare at its price stands, by the last attempt. */
function openStateOf(
  request: HoldRequest,
  { send, pending, last }: ReturnType<typeof useAttempts>,
): OpenState {
  const place = () => {
    void send({ ...request, key: nanoid() });
  };
  if (pending) return { status: 'pending' };
  if (last?.attempt.fareId !== request.fareId) return { status: 'idle', place };
  const { attempt, outcome } = last;
  if (outcome.kind === 'price-changed') return { status: 'price-changed', place };
  if (outcome.kind === 'failed' && attempt.expectedPrice.amount === request.expectedPrice.amount) {
    return {
      status: 'failed',
      retry: () => {
        void send(attempt);
      },
    };
  }
  return { status: 'idle', place };
}

/** The fare of an offer the traveller is on, and its hold: one they can make, or one they have. */
export function useFareHold(
  offer: Offer,
  newestHold: TimedHold | undefined,
): { fareId: FareId; pickFare: (fareId: FareId) => void; state: HoldState } {
  const [picked, setPicked] = useState<FareId>();
  const hold = useLiveHold(newestHold);
  const running = useIsRunning(hold);
  const attempts = useAttempts(offer);
  if (hold && running) {
    return { fareId: hold.fareId, pickFare: setPicked, state: { status: 'held', hold } };
  }

  const fareId = picked ?? hold?.fareId ?? attempts.last?.attempt.fareId ?? 'standard';
  const expectedPrice = fareOf(offer.fares, fareId).price;
  const open = openStateOf({ offerId: offer.id, fareId, expectedPrice }, attempts);
  const ended = hold !== undefined && open.status === 'idle';
  return { fareId, pickFare: setPicked, state: ended ? { ...open, status: 'ended' } : open };
}
