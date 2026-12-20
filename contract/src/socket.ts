import { z } from 'zod';

import type { Currency } from './offer';

/** What a client sends on the socket (docs/adr/0002-realtime-over-websocket.md). */
export const SocketRequestSchema = z.object({
  type: z.enum(['subscribe', 'unsubscribe']),
  channel: z.string().min(1),
});
export type SocketRequest = z.infer<typeof SocketRequestSchema>;

/** What the server sends: `data` is checked by the schema of the channel's kind. */
export const SocketMessageSchema = z.object({ channel: z.string(), data: z.unknown() });
export type SocketMessage = z.infer<typeof SocketMessageSchema>;

/** The channels the server sends on, named the same way on both sides. */
export const channelOf = {
  /** Every offer of a search, each time one of them changes. */
  search: (searchId: string) => `search:${searchId}`,
  /** One offer in one currency, each time it changes; one that already changed is sent on subscribe. */
  offer: (offerId: string, currency: Currency) => `offer:${offerId}:${currency}`,
  /** Every saved offer in one currency, each time one changes; changed ones are sent on subscribe. */
  saved: (currency: Currency) => `saved:${currency}`,
  /** A hold, each time its status changes; one that already ended is sent on subscribe. */
  hold: (holdId: string) => `hold:${holdId}`,
};
