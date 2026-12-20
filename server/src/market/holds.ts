import { randomUUID } from 'node:crypto';

import { channelOf, type Fare, type Hold, type HoldRequest, type Price } from '@contrail/contract';

import type { FlightBook } from './flight-book';
import { searchOfOfferId } from './offers';

const HOLD_MS = 20 * 60_000;

/** A hold as the market keeps it; `serverTime` is added when it is sent. */
type StoredHold = Omit<Hold, 'serverTime'>;

export type HoldResult =
  | { kind: 'created' | 'repeated'; hold: Hold }
  | { kind: 'key-reused' | 'not-found' | 'sold-out' }
  | { kind: 'price-changed'; price: Price };

const sent = (hold: StoredHold): Hold => ({ ...hold, serverTime: new Date().toISOString() });

const fingerprintOf = ({ offerId, fareId, expectedPrice }: HoldRequest) =>
  JSON.stringify([offerId, fareId, expectedPrice.amount, expectedPrice.currency]);

const samePrice = (a: Price, b: Price) => a.amount === b.amount && a.currency === b.currency;

/** The fare to hold, or why it can't be held. */
function checkHold(
  flights: FlightBook,
  { offerId, fareId, expectedPrice }: HoldRequest,
): { kind: 'ok'; fare: Fare } | Exclude<HoldResult, { hold: Hold }> {
  const offer = flights.findOffer(offerId, expectedPrice.currency);
  const fare = offer?.fares.find((each) => each.id === fareId);
  const search = searchOfOfferId(offerId, expectedPrice.currency);
  if (!search || !offer || !fare) return { kind: 'not-found' };
  if (offer.seatsLeft < search.adults) return { kind: 'sold-out' };
  if (!samePrice(fare.price, expectedPrice)) return { kind: 'price-changed', price: fare.price };
  return { kind: 'ok', fare };
}

const newHold = (offerId: string, fare: Fare): StoredHold => ({
  id: randomUUID(),
  offerId,
  fareId: fare.id,
  price: fare.price,
  status: 'active',
  expiresAt: new Date(Date.now() + HOLD_MS).toISOString(),
});

/** What each idempotency key asked for, and the hold it made. */
function createKeyBook() {
  const byKey = new Map<string, { fingerprint: string; holdId: string }>();
  return {
    /** The id of the hold this key made, or 'reused' if the key came with another request. */
    earlier(key: string, request: HoldRequest): string | 'reused' | undefined {
      const earlier = byKey.get(key);
      if (!earlier) return undefined;
      return earlier.fingerprint === fingerprintOf(request) ? earlier.holdId : 'reused';
    },
    remember(key: string, request: HoldRequest, holdId: string) {
      byKey.set(key, { fingerprint: fingerprintOf(request), holdId });
    },
  };
}

type HoldsById = ReadonlyMap<string, StoredHold>;

const activeHoldsOf = (holds: HoldsById, offerId: string): Hold[] =>
  [...holds.values()]
    .filter((hold) => hold.offerId === offerId && hold.status === 'active')
    .reverse()
    .map(sent);

/** The hold a `hold:<id>` channel carries, if it already ended. */
function endedHoldOn(holds: HoldsById, channel: string): Hold | undefined {
  const [kind, id = ''] = channel.split(':');
  const hold = kind === 'hold' ? holds.get(id) : undefined;
  return hold?.status === 'active' ? undefined : hold && sent(hold);
}

/** Holds: a fare's price fixed for 20 minutes (docs/specs/mock-api.md, rules 15–20). */
export function createHolds(flights: FlightBook, send: (channel: string, data: unknown) => void) {
  const holds = new Map<string, StoredHold>();
  const keys = createKeyBook();
  const expiries = new Map<string, NodeJS.Timeout>();

  /** Ends an active hold, gives its seats back and sends it on its channel. */
  function end(hold: StoredHold, status: 'expired' | 'released') {
    clearTimeout(expiries.get(hold.id));
    expiries.delete(hold.id);
    const ended = { ...hold, status };
    holds.set(hold.id, ended);
    flights.takeSeats(hold.offerId, -1);
    send(channelOf.hold(hold.id), sent(ended));
  }

  return {
    place({ key, ...request }: HoldRequest & { key: string }): HoldResult {
      const earlier = keys.earlier(key, request);
      if (earlier === 'reused') return { kind: 'key-reused' };
      const repeated = holds.get(earlier ?? '');
      if (repeated) return { kind: 'repeated', hold: sent(repeated) };
      const checked = checkHold(flights, request);
      if (checked.kind !== 'ok') return checked;
      const hold = newHold(request.offerId, checked.fare);
      flights.takeSeats(hold.offerId, 1);
      holds.set(hold.id, hold);
      expiries.set(
        hold.id,
        setTimeout(() => end(hold, 'expired'), HOLD_MS),
      );
      keys.remember(key, request, hold.id);
      return { kind: 'created', hold: sent(hold) };
    },
    find(id: string): Hold | undefined {
      const hold = holds.get(id);
      return hold && sent(hold);
    },
    /** An offer's active holds, newest first. */
    activeOf: (offerId: string) => activeHoldsOf(holds, offerId),
    /** Ends an active hold early; a hold that already ended stays as it is. */
    release(id: string): 'released' | 'not-found' {
      const hold = holds.get(id);
      if (!hold) return 'not-found';
      if (hold.status === 'active') end(hold, 'released');
      return 'released';
    },
    /** The hold a `hold:<id>` channel carries, if it already ended: a late listener gets it at once. */
    endedOn: (channel: string) => endedHoldOn(holds, channel),
    close() {
      for (const timer of expiries.values()) clearTimeout(timer);
    },
  };
}
