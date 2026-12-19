import type { Airport } from '@contrail/contract';

import { findAirports } from './airports';

/** The mock API's fares and the simulation that moves them (docs/specs/mock-api.md). */
export type Market = {
  /** Airports matching what a traveller typed: a code, or the start of a city or name word. */
  airports(query: string): Airport[];
  /** Stops the market's timers. */
  close(): void;
};

export function createMarket(): Market {
  return {
    airports: findAirports,
    close: () => undefined,
  };
}
