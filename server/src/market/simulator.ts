import type { FlightState } from './offers';

const MIN_WAIT_MS = 5_000;
const MAX_WAIT_MS = 15_000;
const MAX_CHANGES = 3;

const between = (low: number, high: number) => low + Math.random() * (high - low);
const coinFlip = () => Math.random() < 0.5;

/** How long the market waits before its next round of changes. */
export function nextWait(): number {
  return Math.round(between(MIN_WAIT_MS, MAX_WAIT_MS));
}

/** 1 to 3 of the candidates, picked at random, each once. */
export function pickChanged<T>(candidates: T[]): T[] {
  const pool = [...candidates];
  const count = Math.min(pool.length, 1 + Math.floor(Math.random() * MAX_CHANGES));
  return Array.from({ length: count }, () =>
    pool.splice(Math.floor(Math.random() * pool.length), 1),
  ).flat();
}

/** The price moved by a percentage, rounded to the whole dollar, kept within 50–200 % of the starting price. */
export function movePrice(price: number, percent: number, startPrice: number): number {
  const lowest = Math.ceil(startPrice / 2 / 100) * 100;
  const highest = Math.floor((startPrice * 2) / 100) * 100;
  const moved = Math.round((price * (100 + percent)) / 100 / 100) * 100;
  return Math.min(highest, Math.max(lowest, moved));
}

/** One change to a flight: its price moves 3–8 % up or down, or it loses 1 or 2 seats. */
export function change(state: FlightState, startPrice: number): FlightState {
  const version = state.version + 1;
  if (coinFlip()) {
    return { ...state, seatsLeft: Math.max(0, state.seatsLeft - (coinFlip() ? 1 : 2)), version };
  }
  const percent = (coinFlip() ? -1 : 1) * between(3, 8);
  return { ...state, economyPrice: movePrice(state.economyPrice, percent, startPrice), version };
}
